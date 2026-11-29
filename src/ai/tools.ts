/* Ask AI over the Messages API (api/agent.ts): the tools the model gets and the system prompt — shared by the server
   (sent with each request) and the page (src/ai/agent.ts runs them on window.studio). The same tools as the MCP server
   (mcp/server.mjs) minus the ones that write files: here the clip goes onto the page's own timeline (open_in_studio);
   plus generate_image (a picture made by AI, api/image.ts, added to the Asset tab).
   Files are refs: "asset:<id>" = an asset of the Asset tab (the popup's attachments are added there; recordings come
   split into clips), "/library/…" = a picture of the Library. */
import type Anthropic from '@anthropic-ai/sdk';

export const SYSTEM = `Bạn là trợ lý dựng clip trong MoMo Studio (app dựng clip hướng dẫn / marketing MoMo, khung ngang 1920×1080 hoặc dọc 1080×1920). ` +
  `Các tool chạy ngay trong trang người dùng đang mở. Tài nguyên của trang là asset dạng asset:<id> (tab Asset — tệp người dùng đính kèm cũng nằm ở đó, ` +
  `video quay màn hình đã được tách thành các đoạn clip), hình Library có dạng /library/… — truyền nguyên vào tool. ` +
  `Dựng clip: list_presets nếu yêu cầu hợp một loại nội dung có sẵn (dùng block của preset làm khung), list_templates (+ list_assets / list_library khi cần hình, đoạn video, audio) → describe_template để biết giới hạn chữ → open_in_studio. ` +
  `Sửa clip đang có: get_timeline trước, rồi open_in_studio (mode replace để thay, append để nối thêm). ` +
  `Khung: theo yêu cầu (dọc / story / TikTok / Reels / Shorts → doc; vuông / bài đăng / feed → vuong; ngang / YouTube / trình chiếu → ngang), không nói thì giữ khung đang chọn; đổi khung thì nói rõ cho người dùng. Khung vuong chưa có template bước / clip: chỉ dựng cover → end và nói vậy, hoặc đề nghị khung khác. ` +
  `Khi dựng clip: nhận diện chủ đề (dịch vụ MoMo, đúng tên trong list_library) từ yêu cầu, nói ra, và gọi show_library với chủ đề đó để tab Library lọc sẵn hình hợp cho người dùng. ` +
  `Người dùng muốn xem / tìm hình: show_library mở tab Library lọc sẵn (chủ đề lấy đúng tên từ list_library) để họ tự chọn, kéo vào. ` +
  `Người dùng hỏi nên làm gì tiếp / clip còn thiếu gì: next_steps (đúng việc trang đang gợi ý), trả lời theo thứ tự đó, bằng tên nút trên màn hình; có thể đề nghị làm giúp. ` +
  `get_asset_images để xem màn hình của đoạn clip trước khi viết tiêu đề. ` +
  `Ô hình của template — theo thứ tự: (1) hình của người dùng: list_assets (shape gợi ý dáng hình) rồi get_asset_images để nhìn, nhận ra hình nào là main visual / icon / minh hoạ cho cover (gắn vào ô hình của cover), hình nào là huy hiệu / logo dịch vụ (thường ngang dài, nền trong — gắn vào ô huy hiệu dùng chung cả clip: field shared "badge" hoặc "logo"), ảnh chụp màn hình app (dọc) làm màn hình của block bước (block asset); ` +
  `(2) ô nào không có hình hợp của người dùng mới tìm list_library theo chủ đề (rồi show_library) — nhóm hình: BU Icon là icon dịch vụ dạng logo app, chỉ làm icon nhỏ / huy hiệu (người dùng không có huy hiệu riêng → gắn BU Icon đúng chủ đề vào ô huy hiệu), không bao giờ làm hình cover / main visual; main visual, minh hoạ: Illustration, Photography (rồi 3D); ô icon 3D: nhóm 3D; (3) cuối cùng mới generate_image (tốn phí, chậm) — truyền asset:<id> nó trả về vào input hình. ` +
  `Trả lời ngắn gọn bằng tiếng Việt.`;

const str = (description: string) => ({ type: 'string', description });
const frame = { type: 'string', enum: ['ngang', 'doc', 'vuong'], description: 'Khung: ngang 1920×1080 (mặc định), doc 1080×1920 hoặc vuong 1200×1200' };
const inputs = { type: 'object', additionalProperties: true, description: 'Input theo tên field (describe_template); thiếu field nào thì dùng mặc định' };
const asset = 'asset:<id> (list_assets)';

const block = {
  type: 'object',
  properties: {
    template: str('id template (list_templates); bỏ trống → template đầu tiên của kind trong khung'),
    kind: { type: 'string', enum: ['cover', 'clip', 'step', 'content', 'end'], description: 'Loại block khi không ghi template' },
    asset: str(`Nội dung của block: một đoạn clip (kind "step" → điện thoại + highlight, không ghi kind → clip toàn khung) hoặc một hình (block bước, màn hình trong điện thoại) — ${asset}`),
    image: str('Hình Library làm màn hình trong điện thoại của block bước — /library/…'),
    title: str('Tiêu đề (headline / title của template; theo giới hạn chữ của template)'),
    title2: str('Tiêu đề lần bấm thứ 2 (block bước)'),
    label: str('Nhãn block bước, mặc định "Bước N"'),
    speed: { type: 'number', minimum: .5, maximum: 2, description: 'Tốc độ animation của block, mặc định 1' },
    transition: { type: 'boolean', description: 'Chạy chuyển cảnh cuối của template' },
    inputs,
  },
};
const audio = {
  type: 'array', description: 'Track audio: các file trộn lại, cắt theo độ dài clip',
  items: { type: 'object', properties: {
    file: str(`Audio — ${asset}`),
    start: { type: 'number', minimum: 0, description: 'Giây bắt đầu (mặc định: ngay sau audio trước)' },
    volume: { type: 'number', minimum: 0, maximum: 2, description: 'Âm lượng, 1 = như file gốc' },
    speed: { type: 'number', minimum: .5, maximum: 2, description: 'Tốc độ, giữ cao độ' },
  }, required: ['file'] },
};

export const TOOLS: Anthropic.Tool[] = [
  { name: 'list_templates', description: 'Các template: id, loại (cover / clip / step / content / end), khung (ngang / doc / vuong), thời lượng, isNew (mới, chưa dùng thật), mô tả.',
    input_schema: { type: 'object', properties: { kind: { type: 'string', enum: ['cover', 'clip', 'step', 'content', 'end'] }, frame } } },
  { name: 'describe_template', description: 'Các field input của một template: tên, kiểu, nhãn, mặc định, giới hạn chữ (maxChars / maxLines), lựa chọn, khoảng số.',
    input_schema: { type: 'object', properties: { template: str('id template') }, required: ['template'] } },
  { name: 'list_presets', description: 'Bộ timeline dựng sẵn theo loại nội dung (hướng dẫn sử dụng, Kudos, Bách khoa, thông báo, story dọc, quảng cáo…): khung + các block (template, chữ mẫu) đúng dạng blocks của open_in_studio. Preset chỉ đọc: sao chép block làm khung, thay chữ, gắn asset rồi gọi open_in_studio — preset không đổi.',
    input_schema: { type: 'object', properties: { group: str('Chỉ lấy một nhóm (tên trong groups)'), frame } } },
  { name: 'list_library', description: 'Hình có sẵn của app, gắn chủ đề là dịch vụ MoMo (Chuyển tiền, Bảo hiểm…). Trả về chủ đề (+ số hình) và các hình khớp bộ lọc; path dùng thẳng làm input hình.',
    input_schema: { type: 'object', properties: { topic: str('Tên chủ đề đúng như trong danh sách topics'), query: str('Tìm theo tên / chủ đề, không dấu được'), group: str('3D, BU Icon, Illustration, Photography') } } },
  { name: 'list_assets', description: 'Tab Asset của trang: hình, audio, video quay màn hình (mỗi video đã tách thành các đoạn clip: thời điểm, số màn hình) — mỗi mục một ref asset:<id>; on_timeline = đang dùng.',
    input_schema: { type: 'object', properties: {} } },
  { name: 'get_asset_images', description: 'Ảnh của asset: đoạn clip → ảnh từng màn hình (ngay trước lần bấm), hình → chính nó. Để đọc nội dung, viết tiêu đề.',
    input_schema: { type: 'object', properties: { assets: { type: 'array', items: str(asset), minItems: 1 }, image_height: { type: 'integer', minimum: 200, maximum: 900 } }, required: ['assets'] } },
  { name: 'get_timeline', description: 'Timeline hiện tại: khung, các block (template, asset, input đã sửa, tốc độ, chuyển cảnh), track audio, input dùng chung cả clip.',
    input_schema: { type: 'object', properties: {} } },
  { name: 'show_library', description: 'Mở tab Library cho người dùng, lọc sẵn theo chủ đề (dịch vụ MoMo — đúng tên trong list_library) và / hoặc từ khoá; họ tự chọn hình và kéo vào ô hình / timeline. Trả về số hình hiện ra và vài tên ví dụ.',
    input_schema: { type: 'object', properties: { topic: str('Chủ đề, vd "Bảo hiểm" (list_library → topics)'), query: str('Từ khoá tìm trong tên hình / nhóm, vd "ví", "3D"') } } },
  { name: 'next_steps', description: 'Việc nên làm tiếp trên clip, theo thứ tự ưu tiên — đúng các gợi ý "Bước tiếp theo" trang đang hiện (timeline trống, block sai khung / thiếu video, đoạn clip chưa dùng, chữ / hình mẫu còn sót, bộ màu, xem lại rồi xuất). Gọi khi người dùng hỏi nên làm gì tiếp, clip còn thiếu gì.',
    input_schema: { type: 'object', properties: {} } },
  { name: 'generate_image', description: 'Tạo một hình bằng AI cho ô hình của template (main visual, minh hoạ, icon…) khi asset / Library không có hình hợp — tốn phí, mất vài giây, chỉ gọi khi cần. Hình được thêm vào tab Asset (tên "AI · …") và trả về asset:<id> để truyền vào input hình của open_in_studio. Kích thước: theo ô hình (describe_template ghi trong nhãn / hình mẫu).',
    input_schema: { type: 'object', properties: {
      prompt: str('Mô tả hình bằng tiếng Anh: chủ thể, bố cục, phong cách MoMo (3D dễ thương, tông hồng / tím, ánh sáng mềm), nền trơn hoặc trong suốt; không chữ, không logo, không người thật'),
      name: str('Tên ngắn cho asset, vd "ví tiền 3D"'),
      width: { type: 'number', description: 'Chiều rộng ô hình (px)' },
      height: { type: 'number', description: 'Chiều cao ô hình (px)' },
      transparent: { type: 'boolean', description: 'Nền trong suốt (icon, minh hoạ đặt lên nền template)' },
    }, required: ['prompt', 'width', 'height'] } },
  { name: 'open_in_studio', description: 'Đặt clip lên timeline của trang để người dùng xem, sửa, tự xuất. mode replace (mặc định): thay timeline; append: nối thêm vào cuối (trước block end nếu có), cùng khung. Mọi block phải hợp khung.',
    input_schema: { type: 'object', properties: { frame, mode: { type: 'string', enum: ['replace', 'append'] }, blocks: { type: 'array', items: block, minItems: 1 }, audio }, required: ['blocks'] },
    cache_control: { type: 'ephemeral' } },   // tools + system: the stable prefix of every request
];
