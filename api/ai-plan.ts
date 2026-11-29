/* POST /api/ai-plan — the AI side of the need form (src/components/NeedForm.tsx → src/App.tsx, src/lib/aiPlan.ts).
   The page sends what it knows (product, purpose, description, frame, target length, the scenarios of the purpose, the
   templates of the frame — each with what it is for and its input fields —, the colour themes, the names of the user's
   pictures, a screenshot of each step); this function adds the instructions, calls the model and returns its JSON.
   The API key stays here (environment variables), never in the page.

   Any OpenAI-compatible chat-completions endpoint works (AI_BASE_URL); the default is OpenRouter:
     AI_API_KEY   (required)  the provider's key (OpenRouter: sk-or-…)
     AI_BASE_URL  (optional)  default https://openrouter.ai/api/v1 — the function posts to <AI_BASE_URL>/chat/completions
     AI_MODEL     (optional)  the model id — OpenRouter: "<vendor>/<model>", default openai/gpt-4o-mini
     AI_VISION    (optional)  "0" = never send screenshots (model without image input)
   Gemini directly (Google AI Studio key):
     AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
     AI_MODEL=gemini-3.5-flash-lite   (the model name alone, no vendor prefix; ≈ 3 s — gemini-3.8-flash takes ≈ 50 s, near TIMEOUT)

   Runs as a Vercel function (web handler, Node runtime) and, in `yarn dev` / `yarn preview`, as a middleware of the Vite
   server (vite.config.ts → aiApi) reading the same variables from .env.local. Kept in one file with no imports so both
   load it as is.

   mode "plan": one call — read the description (a brief), choose the scenario that fits among the ones of the purpose
                (the bumper for a 6 s clip; only the preset the user chose when `scenario_chosen` is set —
                src/lib/scenarios.ts: each a chain of beats, each beat with its goal and the scenes that can play it), write for each beat one scene with the inputs of its template, and pick
                a colour theme. One plan. What each scene is for and which inputs it takes comes with the scene (its `ai`
                text and config, src/scenes/<id>/). src/lib/aiPlan.ts does the rest: checking, pictures, timing, the timeline.
   mode "fix" : stage 5's rewrite — texts that are over their template's limits come back shorter. */

type Env = Record<string, string | undefined>;
type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
type Message = { role: 'system' | 'user'; content: string | Part[] };

const MAX_BODY = 4_000_000, MAX_SHOTS = 12, TIMEOUT = 55_000;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

const PLAN_RULES = `Bạn là đạo diễn của MoMo Studio. Từ nhu cầu của người dùng, bạn chọn KỊCH BẢN hợp nhất, viết nội dung cho từng cảnh của kịch bản đó và chọn bộ màu.

Dữ liệu gửi kèm:
- "product": chủ đề / sản phẩm người dùng chọn — đây là dịch vụ clip nói về.
- "purpose": mục đích của clip (hướng dẫn sử dụng, quảng cáo khuyến mãi, thông tin sản phẩm hoặc truyền thông nội bộ).
- "description": mô tả của người dùng.
- "scenarios": các kịch bản được phép (thường chỉ có 1–2). Mỗi kịch bản có "when" (dùng khi nào) và "beats" — chuỗi các nhịp của câu chuyện, theo đúng thứ tự. Mỗi nhịp có "goal" (nhịp này phải làm gì, viết thế nào) và "templates" (các template được phép dùng cho nhịp đó).
- "templates": mô tả từng template — "use" (dùng cho việc gì), "seconds" (dài bao lâu), "fields" (các ô của nó).
- "themes": các bộ màu, mỗi bộ có "id" và "label".
- "library": các hình có sẵn được phép dùng — mỗi hình có "name", "group" (nhóm = phong cách: 3D, Illustration, Photography; BU Icon là icon dịch vụ, hợp mọi phong cách) và "topics". "pictures": tên các hình của chính người dùng.
- "visual_styles": các phong cách hình ("id", "label"). "visual_style" (nếu có): phong cách người dùng đã chọn.

Cách làm:
1. Đọc "product", "purpose" và mô tả, ghi "brief". "service" là dịch vụ / tính năng cụ thể trong mô tả, thuộc chủ đề "product"; mô tả không nói rõ thì lấy chính "product".
2. Chọn MỘT kịch bản trong "scenarios" có "when" khớp nhất. Có "scenario_chosen" thì người dùng đã tự chọn kịch bản đó: dùng đúng nó (kể cả khi "when" không khớp hẳn), đi đủ các nhịp của nó.
3. Đi qua các nhịp của kịch bản theo thứ tự. Mỗi nhịp một cảnh (nhịp ghi "scenes" thì theo số đó; nhịp "optional" chỉ thêm khi mô tả có nội dung cho nó). Mỗi cảnh: chọn MỘT template trong "templates" của nhịp đó — cái có "use" hợp nội dung nhất — và viết "inputs" làm đúng "goal" của nhịp.
4. Clip hướng dẫn: thao tác không cần bấm (ví dụ "mở app") không phải là bước. "steps_count" có số thì có đúng chừng đó bước, viết theo các ảnh màn hình "Bước N" kèm theo; là null thì lấy bước từ mô tả (nhiều nhất "max_steps").
5. Kịch bản "bumper" (clip rất ngắn, khoảng 6 giây): chỉ 1 cảnh mở màn, thêm 1 cảnh kết chốt thông điệp nếu mô tả có nội dung cho nó; không có cảnh logo cuối. Chữ thật ngắn — một thông điệp, đọc trong 2–3 giây.
6. Chọn "theme": "id" của một bộ màu trong "themes" hợp với sản phẩm / mục đích.
7. Chọn "visual_style": có "visual_style" thì dùng đúng nó; không có thì chọn MỘT "id" trong "visual_styles" hợp với sản phẩm / mô tả (dịch vụ, tài chính → 3d; con người, đời sống → photo; giải thích thân thiện → illus).

Cách điền "inputs" (một giá trị cho mỗi ô trong "fields" của template, theo đúng "name"):
- "text": mỗi dòng không quá "maxChars" ký tự, không quá "maxLines" dòng, xuống dòng bằng \\n — đếm trước khi viết. "example" là chữ mẫu cho thấy cách ngắt dòng và cách đánh dấu chữ cần nhấn của ô đó (ví dụ "…", *…*, […], **…**, nghĩa của chúng ghi trong "label"): dùng đúng kiểu đánh dấu đó cho 1–3 từ cần nhấn, không chép lại chữ mẫu. Ô không có gì để viết thì để "".
- "choice": một "value" trong "options", hoặc bỏ qua.
- "image": ghi ĐÚNG "name" của MỘT hình trong "pictures" (hình của người dùng, ưu tiên) hoặc trong "library" hợp với "goal" của nhịp, chủ đề của clip và "visual_style" (nhóm của hình phải hợp phong cách đó; BU Icon chỉ cho ô icon). Dùng lại một hình đã chọn ở cảnh khác còn hơn chọn hình không hợp. Chỉ khi không hình nào hợp mới viết 2–5 từ nói hình cần có (ví dụ "người bối rối") — Studio sẽ tìm hình.
- Mọi hình của clip theo cùng MỘT phong cách "visual_style" đã chọn (3d: vật thể / nhân vật 3D; illus: tranh minh hoạ phẳng; photo: ảnh chụp thật) — mô tả mọi hình đúng phong cách đó, không trộn.
- Chữ tiếng Việt, giọng MoMo: ngắn, rõ, thân thiện. CHỈ dùng thông tin có trong mô tả: không bịa tính năng, số liệu, khuyến mãi, cam kết. Mô tả quá ít thông tin thì viết ít, nói chung chung về đúng tên dịch vụ — đừng tự thêm chi tiết.

Chỉ trả về JSON (một phương án duy nhất):
{
  "brief": { "service": "tên dịch vụ / tính năng cụ thể", "chip": "tên đó trong 2–3 từ", "title": "tiêu đề clip", "sub": "dòng phụ", "message": "thông điệp chính", "steps": ["các bước, nếu là hướng dẫn"] },
  "theme": "<id bộ màu trong themes>",
  "visual_style": "<id phong cách trong visual_styles>",
  "plan": { "scenario": "<id kịch bản>", "why": "vì sao kịch bản này hợp, một câu",
    "scenes": [ { "beat": "<id nhịp>", "template": "<id template của nhịp đó>", "inputs": { "<name của ô>": "giá trị" } } ] }
}`;

const FIX_RULES = `Bạn rút gọn chữ cho template video của MoMo. Mỗi mục trong "items" là một đoạn chữ đang vượt giới hạn của template: "maxChars" là số ký tự tối đa của dòng dài nhất (không tính ký tự đánh dấu * " _ [ ] { }), "maxLines" là số dòng tối đa.
Viết lại từng mục cho vừa giới hạn: giữ ý chính, giữ tiếng Việt có dấu, giữ dấu ngoặc kép thẳng quanh chữ highlight nếu đang có, không viết tắt khó hiểu. ĐẾM ký tự từng dòng: mỗi dòng không quá "maxChars" ký tự, không quá "maxLines" dòng, xuống dòng bằng \\n. Nếu chia dòng vẫn không vừa thì bỏ bớt từ phụ (ví dụ "Hướng dẫn", "trên MoMo") cho tới khi vừa.
Chỉ trả về JSON: { "fixes": { "<id của mục>": "chữ mới" } }`;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v : '').slice(0, max);

/** the model's answer as JSON (some models wrap it in a ``` block or add a sentence around it) */
function parseAnswer(s: string): unknown {
  const t = s.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(t); } catch { /* look for the object inside */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
  throw new Error('not JSON');
}

function messagesOf(body: Record<string, unknown>, vision: boolean): Message[] | string {
  if (body.mode === 'fix') {
    const items = Array.isArray(body.items) ? body.items.slice(0, 80) : [];
    if (!items.length) return 'Không có chữ nào cần rút gọn.';
    return [{ role: 'system', content: FIX_RULES }, { role: 'user', content: JSON.stringify({ items }) }];
  }
  if (body.mode !== 'plan') return 'mode phải là "plan" hoặc "fix".';
  const description = str(body.description, 6000).trim();
  if (!description) return 'Thiếu mô tả clip.';
  if (!Array.isArray(body.templates) || !body.templates.length) return 'Thiếu danh sách template.';
  const data = {
    product: str(body.product, 120), purpose: str(body.purpose, 60), description, frame: body.frame, duration: body.duration,
    steps_count: typeof body.steps_count === 'number' ? body.steps_count : null, max_steps: typeof body.max_steps === 'number' ? body.max_steps : 6,
    ...(typeof body.scenario_chosen === 'string' ? { scenario_chosen: str(body.scenario_chosen, 60) } : {}),
    ...(typeof body.visual_style === 'string' ? { visual_style: str(body.visual_style, 20) } : {}),
    visual_styles: Array.isArray(body.visual_styles) ? body.visual_styles : [],
    library: Array.isArray(body.library) ? body.library.slice(0, 40) : [],
    pictures: Array.isArray(body.pictures) ? body.pictures : [],
    scenarios: Array.isArray(body.scenarios) ? body.scenarios : [],
    templates: body.templates,
    themes: Array.isArray(body.themes) ? body.themes : [],
  };
  const shots = (Array.isArray(body.shots) ? body.shots : [])
    .filter((s): s is { label: string; dataURL: string } => !!s && typeof s.label === 'string' && typeof s.dataURL === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(s.dataURL))
    .slice(0, MAX_SHOTS);
  const text = `Dữ liệu:\n${JSON.stringify(data)}`;
  const user: Message = !vision || !shots.length ? { role: 'user', content: text } : {
    role: 'user',
    content: [
      { type: 'text', text: text + '\n\nẢnh màn hình của các asset (nhãn đứng trước mỗi ảnh):' },
      ...shots.flatMap((s): Part[] => [{ type: 'text', text: s.label.slice(0, 120) }, { type: 'image_url', image_url: { url: s.dataURL } }]),
    ],
  };
  return [{ role: 'system', content: PLAN_RULES }, user];
}

export async function plan(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'Chỉ nhận POST.' });
  const key = env.AI_API_KEY;
  if (!key) return json(503, { error: 'Chưa cấu hình AI: đặt biến môi trường AI_API_KEY (và AI_BASE_URL, AI_MODEL nếu không dùng mặc định) — trên Vercel, hoặc trong .env.local khi chạy yarn dev.', code: 'not_configured' });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return json(413, { error: 'Dữ liệu gửi lên quá lớn.' });
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); if (!body || typeof body !== 'object') throw 0; } catch { return json(400, { error: 'Body phải là JSON.' }); }

  const base = (env.AI_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, ''), model = env.AI_MODEL || 'openai/gpt-4o-mini';
  const withImages = messagesOf(body, env.AI_VISION !== '0');
  if (typeof withImages === 'string') return json(400, { error: withImages });
  const textOnly = messagesOf(body, false) as Message[];
  const hasImages = withImages.some(m => typeof m.content !== 'string');
  // not every provider / model takes JSON mode or pictures: on a 400, try again without them
  const tries: { messages: Message[]; jsonMode: boolean }[] = [
    { messages: withImages, jsonMode: true }, { messages: withImages, jsonMode: false },
    ...(hasImages ? [{ messages: textOnly, jsonMode: false }] : []),
  ];
  let last = '';
  for (const t of tries) {
    let r: Response;
    try {
      r = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: t.messages, ...(t.jsonMode ? { response_format: { type: 'json_object' } } : {}) }),
        signal: AbortSignal.timeout(TIMEOUT),
      });
    } catch (e) {
      const timeout = e instanceof Error && e.name === 'TimeoutError';
      return json(504, { error: timeout ? 'AI trả lời quá lâu — thử lại, hoặc rút gọn mô tả / bớt asset.' : `Không gọi được dịch vụ AI (${base}).` });
    }
    if (!r.ok) {
      last = (await r.text().catch(() => '')).slice(0, 300);
      if (r.status === 400) continue;
      const why = r.status === 401 || r.status === 403 ? 'key không hợp lệ hoặc không có quyền dùng model' : r.status === 429 ? 'hết hạn mức / quá nhiều yêu cầu' : `lỗi ${r.status}`;
      return json(502, { error: `Dịch vụ AI từ chối: ${why}.`, detail: last });
    }
    const out = await r.json().catch(() => null) as { choices?: { message?: { content?: unknown } }[]; usage?: unknown; model?: string } | null;
    const content = out?.choices?.[0]?.message?.content;
    const answer = typeof content === 'string' ? content : Array.isArray(content) ? content.map(p => (p as { text?: string })?.text ?? '').join('') : '';
    try { return json(200, { data: parseAnswer(answer), model: out?.model ?? model, usage: out?.usage ?? null, sawImages: t.messages === withImages && hasImages }); }
    catch { return json(502, { error: 'AI trả về nội dung không phải JSON — thử lại.', detail: answer.slice(0, 300) }); }
  }
  return json(502, { error: 'Dịch vụ AI không nhận yêu cầu (400).', detail: last });
}

/* Vercel: web-standard handler */
export function POST(req: Request) {
  return plan(req, process.env);
}
