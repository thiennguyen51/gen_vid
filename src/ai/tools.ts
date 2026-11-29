/* Ask AI over the Messages API (api/agent.ts): the tools the model gets and the system prompt — shared by the server
   (sent with each request) and the page (src/ai/agent.ts runs them on window.studio). The same tools as the MCP server
   (mcp/server.mjs) minus the ones that write files: here the clip goes onto the page's own timeline (open_in_studio).
   Files are refs: "asset:<id>" = an asset of the Asset tab (the popup's attachments are added there; recordings come
   split into clips), "/library/…" = a picture of the Library. */
import type Anthropic from '@anthropic-ai/sdk';

export const SYSTEM = `Bạn là trợ lý dựng clip trong MoMo Studio (app dựng clip hướng dẫn / marketing MoMo, khung ngang 1920×1080 hoặc dọc 1080×1920). ` +
  `Các tool chạy ngay trong trang người dùng đang mở. Tài nguyên của trang là asset dạng asset:<id> (tab Asset — tệp người dùng đính kèm cũng nằm ở đó, ` +
  `video quay màn hình đã được tách thành các đoạn clip), hình Library có dạng /library/… — truyền nguyên vào tool. ` +
  `Dựng clip: list_presets nếu yêu cầu hợp một loại nội dung có sẵn (dùng block của preset làm khung), list_templates (+ list_assets / list_library khi cần hình, đoạn video, audio) → describe_template để biết giới hạn chữ → open_in_studio. ` +
  `Sửa clip đang có: get_timeline trước, rồi open_in_studio (mode replace để thay, append để nối thêm). ` +
  `get_asset_images để xem màn hình của đoạn clip trước khi viết tiêu đề. Trả lời ngắn gọn bằng tiếng Việt.`;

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
  { name: 'open_in_studio', description: 'Đặt clip lên timeline của trang để người dùng xem, sửa, tự xuất. mode replace (mặc định): thay timeline; append: nối thêm vào cuối (trước block end nếu có), cùng khung. Mọi block phải hợp khung.',
    input_schema: { type: 'object', properties: { frame, mode: { type: 'string', enum: ['replace', 'append'] }, blocks: { type: 'array', items: block, minItems: 1 }, audio }, required: ['blocks'] },
    cache_control: { type: 'ephemeral' } },   // tools + system: the stable prefix of every request
];
