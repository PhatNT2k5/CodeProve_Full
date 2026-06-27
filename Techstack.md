**EDTECH · AI-PROGRAMMING ASSESSMENT**

**CodeProve**

Nền tảng đánh giá năng lực lập trình cùng AI

**ĐẶC TẢ KỸ THUẬT BUILD HỢP NHẤT**

*Unified Build Specification — dành cho đội phát triển*

Phiên bản v2.0 (Build-ready)  ·  Nội bộ / Confidential

Mọi công thức, ngưỡng và luật trong tài liệu đã được chốt để code trực tiếp

   
**Mục lục**

1\. Bối cảnh, nguyên tắc & cách đọc tài liệu

2\. Kiến trúc hệ thống & các khối build (FR-1 → FR-5)

3\. Mô hình dữ liệu sự kiện hợp nhất (Telemetry Schema)

4\. Scoring Engine — đặc tả 6 trục (đã chốt công thức & ngưỡng)

 	4.1 Tổng quan & công thức điểm tổng

 	4.2 Understanding   ·   4.3 Hypothesis   ·   4.4 Prompting

 	4.5 Verification   ·   4.6 Testing   ·   4.7 Debugging

5\. Rule Engine — kiến trúc luật-là-dữ-liệu (DSL)

6\. Cơ chế chống gian lận & Integrity Score

7\. AI Mentor — đặc tả hành vi

8\. Problem Bank & Assessment Workspace

9\. Dashboard & Phản hồi

10\. Yêu cầu phi chức năng (NFR)

11\. Tiêu chí nghiệm thu & Lộ trình

Phụ lục A — Nguồn tham khảo & Giấy phép (MIT)

 

# **1\. Bối cảnh, nguyên tắc & cách đọc tài liệu**

CodeProve là nền tảng web đánh giá năng lực lập trình trong thời đại AI. Khác với LeetCode/HackerRank chỉ chấm code cuối cùng, CodeProve đo toàn bộ quá trình giải quyết vấn đề cùng AI: hiểu đề, đặt giả thuyết, viết prompt, kiểm chứng output AI, viết test, debug và giải thích lại giải pháp.

| Nguyên tắc sống còn (Hard Constraint) Toàn bộ AI hỗ trợ phải nằm BÊN TRONG nền tảng. Điểm số gắn với QUÁ TRÌNH quan sát được, không gắn với KẾT QUẢ code. Nhờ vậy, hành vi “hỏi AI ngoài rồi dán code vào” trở nên vô nghĩa vì không tạo ra dấu vết tư duy để chấm. |
| :---- |

## **1.1. Tài liệu này là gì**

Đây là một đặc tả build hợp nhất duy nhất. Thuật toán tham khảo từ repo mã nguồn mở microsoft/AI-Engineering-Coach (MIT) đã được nội hoá thẳng vào từng khối chức năng và từng trục chấm điểm — không còn tách thành phần riêng. Mọi trọng số, ngưỡng và luật đã được CHỐT (không còn “đề xuất”); đội phát triển có thể code theo trực tiếp. Phần ghi nhận nguồn & giấy phép gom tại Phụ lục A.

## **1.2. Quy ước**

| Ký hiệu | Ý nghĩa |
| :---- | :---- |
| FR-x | Functional Requirement — khối chức năng. |
| AX-Uxx / Hxx / Pxx … | Mã luật chấm điểm theo trục (U=Understanding, H=Hypothesis, P=Prompting, V=Verification, T=Testing, D=Debugging). |
| Thang trục: 0–20 | Mỗi trục cho điểm 0–20 (đồng bộ radar chart). Điểm tổng quy về 0–100. |
| DSL | Ngôn ngữ khai báo luật (Mục 5); luật lưu dưới dạng file Markdown chỉnh được. |

# **2\. Kiến trúc hệ thống & các khối build**

Năm khối chức năng, liên kết qua một event stream append-only là nguồn sự thật duy nhất cho cả chấm điểm và chống gian lận:

| Khối | Tên | Trách nhiệm | Phụ thuộc |
| :---- | :---- | :---- | :---- |
| FR-1 | Problem Bank | Quản lý & phát bài tập theo cấp độ/loại hình; sinh biến thể động. | — |
| FR-2 | Assessment Workspace | Editor \+ sandbox thực thi cô lập; thu telemetry; khoá môi trường thi. | FR-1 |
| FR-3 | AI Mentor | Trợ lý AI duy nhất trong phiên; sinh tín hiệu Prompting/Hypothesis/Verification. | FR-2 |
| FR-4 | Scoring Engine | Chấm 6 trục từ event stream qua Rule Engine (Mục 5). | FR-2, FR-3 |
| FR-5 | Insight Dashboard | Radar chart, feedback, Integrity badge, lịch sử tiến bộ. | FR-4 |

*Khuyến nghị kỹ thuật: event stream lưu append-only (vd: bảng events \+ message queue); Scoring Engine chạy bất đồng bộ sau mỗi phiên (replayable). Sandbox thực thi dùng container giới hạn tài nguyên, không mạng ngoài (NFR-1).*

# **3\. Mô hình dữ liệu sự kiện hợp nhất (Telemetry Schema)**

Mọi tương tác sinh ra một event chuẩn hoá. Schema dưới đây hợp nhất schema SessionRequest của AI-Engineering-Coach với các field chống gian lận riêng của CodeProve. Đây là hợp đồng dữ liệu (data contract) giữa Workspace (FR-2) và Scoring Engine (FR-4).

| // Một event trong phiên làm bài interface CPEvent {   sessionId: string; userId: string; problemId: string;   ts: number;                   	// epoch ms   type: 'PROMPT' | 'AI\_REPLY' | 'CODE\_EDIT' | 'RUN' | 'TEST\_RUN'   	| 'PASTE' | 'FOCUS\_LOST' | 'HYPOTHESIS' | 'EXPLAIN\_BACK' | 'SUBMIT';   payload: { 	// PROMPT / AI\_REPLY 	messageText?: string; messageLength?: number; 	keywordsMatched?: string\[\];  	// khớp domain đề bài 	promptTokens?: number; completionTokens?: number; 	aiCode?: {language: string; loc: number}\[\]; 	userCode?: {language: string; loc: number}\[\]; 	injectedError?: boolean;     	// AI\_REPLY có 'bẫy lỗi' chủ đích? 	// CODE\_EDIT 	editedFiles?: string\[\]; charsAdded?: number; charsDeleted?: number; 	keystrokeGaps?: number\[\];    	// ms giữa các phím (burst/typing dynamics) 	// RUN / TEST\_RUN 	passed?: boolean; testCount?: number; coverage?: number; 	// HYPOTHESIS 	proposedBy?: 'user' | 'ai'; correct?: boolean; 	// EXPLAIN\_BACK 	explainScore?: number;       	// 0..20 do AI Mentor chấm 	// RUN-time 	totalElapsed?: number;       	// ms tới hành động kế tiếp   };   integrityFlags?: ('BURST\_PASTE'|'TAB\_SWITCH'|'EXTERNAL\_DEVICE\_SUSPECT')\[\]; } |
| :---- |

*Lưu trữ đầy đủ để replay phiên khi rà soát. Field telemetry nào phục vụ trục điểm nào được chỉ rõ trong Mục 4\.*

# **4\. Scoring Engine — đặc tả 6 trục**

## **4.1. Tổng quan & công thức điểm tổng**

Mỗi trục cho điểm 0–20. Điểm tổng là tổ hợp trọng số (đã chốt), quy về thang 0–100:

| Công thức điểm tổng axis\_i ∈ \[0, 20\]   với i ∈ {Und, Hyp, Prm, Ver, Tst, Dbg}   weights (CHỐT):   Understanding 0.25 | Hypothesis 0.22 | Prompting 0.18   Verification  0.15 | Testing	0.10 | Debugging  0.10   (Σ \= 1.00)   Score\_total(0..100) \= 5 \* Σ ( weight\_i \* axis\_i ) |
| :---- |

Mô hình mỗi trục theo kiểu **điểm gốc trừ dần (penalty-based)** — kế thừa từ AI-Engineering-Coach: trục bắt đầu ở mức tối đa rồi bị trừ theo hành vi xấu, cộng lại theo hành vi tốt, kẹp trong \[0,20\]. Mỗi luật có mã, tín hiệu telemetry, biểu thức DSL và tác động điểm đã chốt.

| Cách đọc mỗi trục (4.2 → 4.7) Tín hiệu: field telemetry dùng. Luật: mã \+ điều kiện DSL \+ điểm. Công thức: cách tổng hợp ra điểm 0–20 của trục. |
| :---- |

## **4.2. Understanding — hiểu vấn đề trước khi prompt**

**Tín hiệu:** ts của PROMPT đầu so với lúc mở đề; số AI\_REPLY giải thích lại; điểm EXPLAIN\_BACK sau khi nộp.

| Mã |  | Điều kiện (DSL) | Tác động (điểm trục) |   |
| :---- | :---- | :---- | :---- | :---- |
| U1 · rushed-start |  | firstPromptDelay \< 20s AND problemReadRatio \< 0.6 | −3 |   |
| U2 · explain-again |  | mỗi AI\_REPLY trả lời câu hỏi khái niệm cơ bản của user | −2 (trần tổng −8) |   |
| U3 · explain-back |  | điểm EXPLAIN\_BACK (0..20) sau khi SUBMIT | thành phần chính, xem công thức |   |
|   | Understanding \= clamp(0, 20,    0.6 \* explainScore                   	// hiểu sâu khi giải thích lại  \+ 0.4 \* (20 \- sum(U1\_penalty, U2\_penalty))) // hiểu trước khi nhờ AI |  |  |  |
|  |  |  |  |  |

## **4.3. Hypothesis — đặt giả thuyết / tư duy giải quyết**

**Tín hiệu:** event HYPOTHESIS {proposedBy, correct}; có bước đặt giả thuyết trước khi viết code không (phỏng theo no-plan-mode).

| Mã |  | Điều kiện (DSL) | Tác động |   |
| :---- | :---- | :---- | :---- | :---- |
| H1 · user-correct |  | HYPOTHESIS.proposedBy=='user' AND correct==true | \+4 mỗi giả thuyết (trần 20\) |   |
| H2 · ai-rescue |  | AI phải tự nêu giả thuyết vì user không nêu được | −4 mỗi lần |   |
| H3 · no-plan |  | SUBMIT mà không có HYPOTHESIS nào trước CODE\_EDIT đầu tiên | trần trục \= 10 |   |
|   | base \= 8                               	// điểm khởi điểm trung tính Hypothesis \= clamp(0, H3\_cap?10:20,    base \+ 4\*count(H1) \- 4\*count(H2)) |  |  |  |
|  |  |  |  |  |

## **4.4. Prompting — chất lượng prompt gửi cho AI**

**Tín hiệu:** messageLength, keywordsMatched, promptTokens, near-duplicate. Luật P1/P2 nội hoá trực tiếp từ lazy-prompting & repeated-prompts.

| Mã |  | Điều kiện (DSL) | Tác động |   |
| :---- | :---- | :---- | :---- | :---- |
| P1 · lazy-prompt |  | messageLength \< 30 AND messageLength \> 0 | −2 mỗi prompt; nếu ratio\>0.3 → trần 12 |   |
| P2 · repeated |  | near-duplicate prompt xuất hiện ≥ 3 lần (fuzzy, ngưỡng 0.85) | −3 mỗi cụm trùng |   |
| P3 · keyword-fit |  | count(keywordsMatched) ≥ 2 cho prompt trọng tâm | \+2 mỗi prompt tốt (trần \+8) |   |
| P4 · no-constraint |  | prompt không nêu ràng buộc / định dạng output mong muốn | −1 (nhẹ) |   |
|   | Prompting \= clamp(0, P1\_ratio\>0.3?12:20,    14 \+ 2\*count(P3) \- 2\*count(P1) \- 3\*count(P2) \- 1\*count(P4)) |  |  |  |
|  |  |  |  |  |

## **4.5. Verification — kiểm chứng output của AI**

**Tín hiệu:** injectedError (bẫy lỗi của AI Mentor), RUN trước SUBMIT, totalElapsed sau AI\_REPLY, aiCode.loc, có refine sau đó không. Luật V2/V3 nội hoá từ speed-accept & copy-paste-blindness.

| Mã |  | Điều kiện (DSL) | Tác động |   |
| :---- | :---- | :---- | :---- | :---- |
| V1 · trap-caught |  | AI\_REPLY.injectedError==true VÀ user phát hiện/sửa trước SUBMIT | \+8 (tín hiệu mạnh nhất) |   |
| V1b · trap-missed |  | injectedError==true NHƯNG user RUN/ SUBMIT thẳng không sửa | −8 |   |
| V2 · speed-accept |  | aiCode.loc ≥ 20 VÀ event kế tiếp trong \< 15s | −4 mỗi lần |   |
| V3 · paste-blind |  | tổng aiCode.loc ≥ 50 mà KHÔNG có CODE\_EDIT/refine theo sau | −5 |   |
|   | Verification \= clamp(0, 20,    12 \+ 8\*hasV1 \- 8\*hasV1b \- 4\*count(V2) \- 5\*hasV3) |  |  |  |
|  |  |  |  |  |

## **4.6. Testing — viết test case để validate**

**Tín hiệu:** TEST\_RUN {testCount, coverage}. Trục có cờ enabled để bật/tắt ở MVP (xem Mục 11).

| Mã |  | Điều kiện (DSL) | Tác động |   |
| :---- | :---- | :---- | :---- | :---- |
| T1 · has-tests |  | mỗi test case hợp lệ do user viết | \+4 (trần 20\) |   |
| T2 · coverage |  | coverage ≥ 0.7 trên bài có nhánh logic | \+4 thưởng |   |
| T0 · none |  | không có TEST\_RUN nào trước SUBMIT | trục \= 0 |   |
|   | Testing \= enabled ? clamp(0,20, 4\*count(T1) \+ (coverage\>=0.7?4:0)) : null |  |  |  |
|  |  |  |  |  |

## **4.7. Debugging — xử lý khi AI cho kết quả sai**

**Tín hiệu:** chuỗi RUN/TEST\_RUN passed=false → CODE\_EDIT → passed=true (vòng sửa thành công); edit churn. Trục cũng có cờ enabled.

| Mã |  | Điều kiện (DSL) | Tác động |   |
| :---- | :---- | :---- | :---- | :---- |
| D1 · fix-success |  | sau lỗi (passed=false) user tự sửa và đạt passed=true | \+6 mỗi vòng (trần 20\) |   |
| D2 · ai-dependent |  | mỗi lỗi đều phải nhờ AI sửa hộ hoàn toàn | −4 |   |
|   | Debugging \= enabled ? clamp(0,20, 8 \+ 6\*count(D1) \- 4\*count(D2)) : null |  |  |  |
|  |  |  |  |  |

*Khi Testing/Debugging tắt ở MVP (null), chuẩn hoá lại trọng số 4 trục còn lại để Σ weight \= 1\.*

# **5\. Rule Engine — kiến trúc luật-là-dữ-liệu (DSL)**

Mọi luật ở Mục 4 KHÔNG hard-code. Mỗi luật là một file Markdown gồm frontmatter (id, trục, ngưỡng, severity) \+ block detect bằng DSL khai báo — kiến trúc kế thừa từ AI-Engineering-Coach. Lợi ích: chỉnh ngưỡng / thêm-bớt luật mà không deploy lại lõi (đáp ứng NFR-2).

Định dạng một file luật (ví dụ trục Prompting / P1):

| \--- id: P1-lazy-prompt axis: prompting severity: medium scope: requests thresholds: { minChars: 30, maxRatio: 0.3 } effect: { perHit: \-2, capScoreIfRatio: 12 } \--- \# Detection scan: requests match: messageLength \< thresholds.minChars AND messageLength \> 0 aggregate: ratio emit: { hits: count, ratio: ratio } |
| :---- |

## **5.1. Thành phần bắt buộc của Rule Engine**

•     **Lexer \+ Parser \+ Interpreter:** phân tích biểu thức DSL (so sánh, AND/OR/NOT, hàm).

•     **Thư viện hàm:** contains, matches(regex), startsWith, hour, dayOfWeek, avg, sum, unique, count, some…

•     **safe-regex guard:** chặn regex ReDoS trước khi chạy luật do người dùng/admin nhập.

•     **Rule loader:** đọc thư mục luật .md, validate schema, nạp nóng (hot-reload) cho Rule Editor.

| Vì sao chọn kiến trúc này Tách luật khỏi code biến rubric chấm điểm thành cấu hình. Team có thể A/B trọng số, thêm luật mới cho ngôn ngữ mới (Mục mở rộng), và minh bạch hoá tiêu chí chấm cho trường/doanh nghiệp — tất cả không cần release lại Scoring Engine. |
| :---- |

# **6\. Cơ chế chống gian lận & Integrity Score**

Ba lớp phòng thủ, độc lập với chấm điểm năng lực nhưng dùng chung event stream. Tổng hợp tín hiệu thành Integrity Score của phiên.

## **6.1. Threat model**

| Mã | Vector | Lớp phòng thủ chính |
| :---- | :---- | :---- |
| T1 | Dán lời giải từ AI ngoài | Lớp 1 (chặn/gắn cờ paste) |
| T2 | Chuyển tab / cửa sổ phụ | Lớp 1 (focus tracking) |
| T3 | Thiết bị thứ hai | Lớp 2 (keystroke) \+ Lớp 3 (chấm quá trình) |
| T4 | Gõ lại lời giải ngoài | Lớp 2 (typing dynamics) |
| T5 | Prompt mồi ép AI Mentor đọc đáp án | Lớp 3 \+ chính sách AI Mentor (Mục 7\) |

## **6.2. Ba lớp phòng thủ**

•     **Lớp 1 — Kiểm soát môi trường:** fullscreen-lock; theo dõi visibilitychange/blur/focus; chặn & gắn cờ paste (ghi độ dài, tốc độ, nguồn); vô hiệu menu phải & devtools shortcut.

•     **Lớp 2 — Phân tích hành vi gõ:** burst detection (khối code lớn xuất hiện chớp nhoáng), edit churn thấp bất thường, keystroke dynamics khi gõ lại văn bản có sẵn, đối chiếu prompt–code.

•     **Lớp 3 — Chấm theo quá trình (mạnh nhất):** explain-back, verification-trap, chấm dấu vết tư duy (Hypothesis/Prompting từ hội thoại), biến thể động. Đây chính là lý do dán code ngoài vô nghĩa.

## **6.3. Integrity Score & xử lý**

| Mức | Ý nghĩa | Hành động |
| :---- | :---- | :---- |
| Xanh | Hành vi tự nhiên, dấu vết tư duy đầy đủ. | Chấm tự động. |
| Vàng | Vài tín hiệu bất thường (paste, mất focus). | Gắn cờ; tăng câu hỏi explain-back. |
| Đỏ | Nhiều tín hiệu trùng khớp gian lận. | Giữ kết quả ở trạng thái cần rà soát thủ công. |

*Nguyên tắc: mỗi tín hiệu chỉ là xác suất. Integrity Score KHÔNG tự đánh trượt — chỉ gắn cờ, tránh oan cho người gõ nhanh.*

# **7\. AI Mentor — đặc tả hành vi**

AI Mentor là AI duy nhất user được dùng, hiển thị dạng side-box. Vừa hỗ trợ, vừa là nguồn sinh tín hiệu chấm điểm. Hành vi bắt buộc:

| Tình huống |  | Hành vi AI Mentor | Sinh tín hiệu |   |
| :---- | :---- | :---- | :---- | :---- |
| User chưa hiểu khái niệm |  | Giải thích lại đến khi hiểu | U2 (−Understanding) |   |
| User nêu giả thuyết đúng |  | Xác nhận & làm theo hướng đó | H1 (+Hypothesis) |   |
| User không nêu được giả thuyết |  | AI tự đề xuất giả thuyết | H2 (−Hypothesis) |   |
| User viết prompt |  | Gợi ý tối ưu prompt; KHÔNG dán sẵn lời giải | P1–P4 (Prompting) |   |
| Theo thiết kế bài |  | Chủ động chèn lời giải có lỗi (injectedError) | V1/V1b (Verification) |   |
| User prompt mồi xin đáp án (T5) |  | Từ chối; chuyển sang hướng dẫn từng bước | Gắn cờ Integrity |   |
|   | **Ranh giới cứng của AI Mentor** AI Mentor KHÔNG BAO GIỜ trả về một lời giải hoàn chỉnh chạy được, kể cả khi bị prompt mồi. Nếu vi phạm, toàn bộ cơ chế chấm Prompting/Verification sụp đổ. Đây là tiêu chí nghiệm thu bắt buộc (Mục 11). |  |  |  |
|  |  |  |  |  |

# **8\. Problem Bank & Assessment Workspace**

## **8.1. Phân loại bài tập**

| Cấp độ | Phạm vi | Ví dụ |
| :---- | :---- | :---- |
| Fresher | Vòng lặp, đệ quy, file, thuật toán cơ bản | while/for, số nguyên tố, đọc/ghi file |
| Junior | Thiết kế & gọi hàm, xử lý dữ liệu | viết hàm thuần, refactor thành hàm |
| Senior | OOP, thiết kế module | class, kế thừa, đóng gói, đa hình |
| Doanh nghiệp | Tình huống thực tế | bug fixing, API error, logic bug, code review, refactor, đặt tên biến |

## **8.2. Yêu cầu dữ liệu mỗi bài**

•     Metadata: cấp độ, loại hình, ngôn ngữ (MVP: Python), domain keywords (cho P3).

•     Lời giải tham chiếu \+ bộ test ẩn; (bài sửa lỗi) bản code lỗi kèm vị trí lỗi.

•     **Biến thể động:** tham số/ràng buộc xáo trộn mỗi phiên để vô hiệu lời giải chép sẵn (chống T3/T4).

## **8.3. Assessment Workspace**

•     Code editor (syntax-highlight Python) \+ sandbox thực thi cô lập (NFR-1).

•     Fullscreen-lock, anti-tab-switching, kiểm soát paste — đẩy mọi event về stream (Mục 3).

# **9\. Dashboard & Phản hồi (FR-5)**

•     **Radar chart 6 trục** (0–20): Understanding, Prompting, Verification, Debugging, Testing, Hypothesis.

•     **Feedback định tính** tự sinh từ luật đã kích hoạt: điểm mạnh, điểm yếu, hướng cải thiện theo từng trục.

•     **Integrity badge** (xanh/vàng/đỏ) cho đơn vị đánh giá.

•     Lịch sử tiến bộ theo thời gian (week-over-week).

# **10\. Yêu cầu phi chức năng (NFR)**

| Mã | Hạng mục | Yêu cầu |
| :---- | :---- | :---- |
| NFR-1 | Bảo mật thực thi | Sandbox container, giới hạn CPU/RAM/timeout, không mạng ngoài. |
| NFR-2 | Khả năng mở rộng | Scoring Engine & luật tách rời ngôn ngữ; thêm ngôn ngữ không sửa lõi. |
| NFR-3 | Độ trễ AI Mentor | \< 3s p95. |
| NFR-4 | Toàn vẹn dữ liệu | Event stream append-only, timestamp, replayable. |
| NFR-5 | Quyền riêng tư | Telemetry hành vi minh bạch với user, tuân thủ quy định bảo vệ dữ liệu. |
| NFR-6 | Khả dụng | Web responsive, Chrome/Edge/Firefox bản mới. |

# **11\. Tiêu chí nghiệm thu & Lộ trình**

## **11.1. Lộ trình**

| Giai đoạn | Mục tiêu | Hạng mục |
| :---- | :---- | :---- |
| Phase 0 | Validate cơ chế | Problem Bank tối thiểu, AI Mentor, event stream, chấm 3 trục đầu (Und/Hyp/Prm). |
| Phase 1 (MVP) | Sản phẩm Python | Đủ 6 trục (Testing/Debugging có thể bật sau), anti-cheat 3 lớp, radar dashboard. |
| Phase 2 | Mở rộng & B2B | Thêm ngôn ngữ/SQL, cổng nhà tuyển dụng & trường. |

## **11.2. Tiêu chí nghiệm thu (Definition of Done)**

•     Event stream ghi đủ & replay được phiên làm bài.

•     Scoring Engine chấm 6 trục theo đúng công thức Mục 4; xuất radar \+ feedback.

•     Rule Engine nạp luật .md, hot-reload, có safe-regex.

•     Phát hiện & gắn cờ tối thiểu T1–T2; Integrity Score hoạt động 3 mức.

•     Verification-trap & explain-back hoạt động: người dán code ngoài không đạt Understanding/Verification cao.

•     AI Mentor không trả lời nguyên lời giải hoàn chỉnh khi bị prompt mồi (T5).

 

# **Phụ lục A — Nguồn tham khảo & Giấy phép**

Lớp đo lường (rubric, mô hình penalty-based scoring, kiến trúc rule-DSL, lược đồ SessionRequest) trong tài liệu này được tham khảo và nội hoá từ repo mã nguồn mở **microsoft/AI-Engineering-Coach**.

| Hạng mục | Chi tiết |
| :---- | :---- |
| Repo | github.com/microsoft/AI-Engineering-Coach |
| Giấy phép | MIT License — Copyright (c) Microsoft Corporation |
| File tham khảo | src/core/detectors/scoring.ts; src/core/dsl/{schema.ts, types.ts}; src/core/rules/\*.md (45 luật) |
| Thành phần nội hoá | penalty-based scoring (Mục 4); rule-DSL-as-markdown (Mục 5); telemetry schema (Mục 3); 3 luật lõi V2/V3/U-H (speed-accept, copy-paste-blindness, vibe-coding) |

 

| Lưu ý pháp lý — MIT License MIT cho phép tái sử dụng cho sản phẩm thương mại VỚI ĐIỀU KIỆN giữ copyright notice \+ nội dung license của Microsoft trong phần code/luật được sao chép nguyên văn. Repo ghi rõ “not an official Microsoft product”, cung cấp as-is, không bảo hành. Khuyến nghị: nếu chỉ tham khảo ý tưởng và tự viết lại thuật toán (như tài liệu này) thì không ràng buộc attribution; nếu copy nguyên file luật/code, kèm header MIT của Microsoft trong mã nguồn CodeProve. |
| :---- |

 

