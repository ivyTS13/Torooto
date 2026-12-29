import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MAJOR_ARCANA = [
  {
    suit: "Major Arcana", pos: 0, name: "0 - The Fool", ez: "Air / Uranus",
    uk: "new beginnings, curiosity, leap of faith", rk: "recklessness, hesitation, blind risk",
    um: "Marks an unscripted threshold entered with curiosity and openness. Stay willing to test small unknowns before every guarantee exists; beginner's mind unlocks momentum heavier cards cannot.",
    rm: "Signals either leaping without basic preparation or stalling out of fear of looking inexperienced. Check practical constraints before committing, or take one small reversible first step.",
    vi: { name: "0 - Kẻ Khờ", ez: "Khí / Thiên Vương Tinh", uk: "khởi đầu mới, tò mò, bước nhảy niềm tin", rk: "liều lĩnh, do dự, rủi ro mù quáng", um: "Đánh dấu ngưỡng cửa mới mở ra với tinh thần tò mò và cởi mở. Hãy thử nghiệm từng bước nhỏ thay vì chờ đợi sự chắc chắn tuyệt đối.", rm: "Cảnh báo sự liều lĩnh thiếu chuẩn bị hoặc nỗi sợ sai lầm khiến bạn chần chừ. Hãy kiểm tra nền tảng thực tế trước khi tiến lên." },
    zh: { name: "0 - 愚者", ez: "風 / 天王星", uk: "全新開始、好奇心、信心一躍", rk: "魯莽、猶豫不決、盲目冒險", um: "象徵帶著好奇與開放踏入未知起點。不必等待百分之百保證，先以小而可逆的步伐嘗試，往往能開啟意想不到的動能。", rm: "提醒注意兩極：毫無準備的衝動冒進，或因害怕出錯而裹足不前。先檢視現實條件，再決定下一步。" },
  },
  {
    suit: "Major Arcana", pos: 1, name: "I - The Magician", ez: "Air / Mercury",
    uk: "agency, skill, focused execution", rk: "scattered focus, self-doubt, manipulation",
    um: "Confirms you already hold the skills, voice, and resources to translate intent into results. Align action, speech, and schedule around one deliberate objective.",
    rm: "Points to scattered effort, underused competence, or persuasive charm outstripping real substance. Narrow your focus and verify claims against concrete proof.",
    vi: { name: "I - Ảo Thuật Gia", ez: "Khí / Thủy Tinh", uk: "chủ động, kỹ năng, tập trung thực thi", rk: "phân tán, tự nghi ngờ, thao túng", um: "Khẳng định bạn đã có đủ kỹ năng và nguồn lực để biến ý tưởng thành kết quả thực tế. Hãy dồn sự tập trung vào một mục tiêu rõ ràng.", rm: "Cảnh báo năng lượng phân tán, lãng phí năng lực hoặc lời nói hào nhoáng thiếu thực chất. Hãy thu gọn ưu tiên và kiểm chứng sự thật." },
    zh: { name: "I - 魔術師", ez: "風 / 水星", uk: "主導權、技巧、專注落實", rk: "分散注意力、自我懷疑、操弄", um: "確認你已具備把想法化為成果的資源與能力。將行動、溝通與時間對準單一明確目標，便能有效展現實力。", rm: "指出能量分散、未善用自身專長，或表象魅力大於實質內容。收斂優先順序，並以具體事實查證承諾。" },
  },
  {
    suit: "Major Arcana", pos: 2, name: "II - The High Priestess", ez: "Water / Moon",
    uk: "intuition, stillness, hidden facts", rk: "ignoring instinct, secrecy, noise",
    um: "Calls for quiet discernment while key facts remain unfinished. Pause before forcing answers; subtle patterns and gut hesitation surface more clearly in stillness.",
    rm: "Shows external chatter drowning out honest instinct, or withholding truth when candid clarity is overdue. Slow down and check what feels off beneath surface talk.",
    vi: { name: "II - Nữ Tư Tế", ez: "Nước / Mặt Trăng", uk: "trực giác, tĩnh lặng, thông tin ẩn", rk: "phớt lờ linh cảm, giấu giếm, nhiễu loạn", um: "Khuyên bạn lắng nghe trực giác và giữ bình tĩnh khi dữ kiện chưa lộ rõ. Đừng ép buộc câu trả lời; sự tĩnh lặng giúp nhìn thấu quy luật ngầm.", rm: "Cho thấy tiếng ồn bên ngoài đang lấn át tiếng nói nội tâm, hoặc bạn đang giữ kín điều cần nói thẳng. Hãy chậm lại để kiểm chứng cảm giác bất an." },
    zh: { name: "II - 女祭司", ez: "水 / 月亮", uk: "直覺、沉靜、隱而未顯的事實", rk: "忽略直覺、過度隱瞞、外界雜訊", um: "提醒在關鍵資訊尚未浮現前先保持沉靜與觀察。急於逼問答案容易失準，安靜下來更能察覺潛在脈絡與細微警訊。", rm: "顯示外界聲音蓋過真實直覺，或在不該保留時選擇隱瞞。放慢節奏，檢視表面對話下令你在意的不協調。" },
  },
  {
    suit: "Major Arcana", pos: 3, name: "III - The Empress", ez: "Earth / Venus",
    uk: "abundance, nourishment, creative growth", rk: "depletion, over-giving, creative block",
    um: "Favors organic growth, creative incubation, and caring for physical foundations. Projects and bonds flourish when sleep, environment, and patience are tended first.",
    rm: "Highlights creative drought, neglecting personal rest, or over-giving until exhausted. Step back from forcing output and replenish your own baseline.",
    vi: { name: "III - Nữ Hoàng", ez: "Đất / Kim Tinh", uk: "dồi dào, nuôi dưỡng, sáng tạo", rk: "kiệt sức, cho đi quá mức, bế tắc sáng tạo", um: "Ủng hộ sự phát triển tự nhiên, sáng tạo bền bỉ và chăm sóc nền tảng thể chất. Công việc và tình cảm nảy nở khi bạn biết nuôi dưỡng từ gốc.", rm: "Nhấn mạnh tình trạng cho đi quá sức, cạn kiệt sáng tạo hoặc bỏ quên bản thân. Hãy ngừng ép kết quả và nạp lại năng lượng trước." },
    zh: { name: "III - 皇后", ez: "土 / 金星", uk: "豐盛、滋養、創造力成長", rk: "耗竭、過度付出、靈感阻塞", um: "有利於有機成長、創意孕育與生活根基的照護。先顧好睡眠、環境與耐心節奏，計畫與關係自然會穩定開花。", rm: "反映創造力枯竭、忽略自我照顧，或過度付出導致失衡。暫停強求產出，先補回自己的能量基底。" },
  },
  {
    suit: "Major Arcana", pos: 4, name: "IV - The Emperor", ez: "Fire / Aries",
    uk: "structure, authority, firm boundaries", rk: "rigidity, control, weak discipline",
    um: "Calls for clear rules, reliable schedules, and accountable leadership. Firm boundaries and steady execution stabilize pressure far better than improvisation.",
    rm: "Warns of inflexible control and micromanagement, or the opposite pole: drifting without follow-through or boundaries. Replace rigidity with calm consistency.",
    vi: { name: "IV - Hoàng Đế", ez: "Lửa / Bạch Dương", uk: "cấu trúc, thẩm quyền, ranh giới vững", rk: "cứng nhắc, kiểm soát quá mức, thiếu kỷ luật", um: "Kêu gọi thiết lập quy tắc rõ ràng, lịch trình chắc chắn và tinh thần chịu trách nhiệm. Ranh giới vững giúp vượt qua áp lực hiệu quả hơn ứng biến.", rm: "Cảnh báo sự độc đoán cứng nhắc hoặc thiếu kỷ luật buông lỏng. Hãy thay kiểm soát gắt gao bằng sự kiên định điềm tĩnh." },
    zh: { name: "IV - 皇帝", ez: "火 / 牡羊座", uk: "結構、權威、明確界線", rk: "僵化、過度控制、缺乏紀律", um: "需要建立清楚規則、可靠時程與負責任的主導力。穩定的界線與一致執行力，遠比臨場硬撐更能化解壓力。", rm: "警示僵化強硬與微觀管理，或另一極端的拖延散漫與失去邊界。以穩定一致取代強勢控管。" },
  },
  {
    suit: "Major Arcana", pos: 5, name: "V - The Hierophant", ez: "Earth / Taurus",
    uk: "tradition, mentorship, shared standards", rk: "questioning dogma, autonomy, nonconformity",
    um: "Points toward proven standards, credible mentorship, and shared ethical frameworks. Leaning on tested foundations or spoken commitments accelerates reliable progress.",
    rm: "Signals outgrowing inherited rules or rigid expectations that no longer fit reality. Keep timeless ethics while revising outdated habits consciously.",
    vi: { name: "V - Giáo Hoàng", ez: "Đất / Kim Ngưu", uk: "truyền thống, cố vấn, chuẩn mực chung", rk: "phản biện giáo điều, tự chủ, phá cách", um: "Hướng về chuẩn mực đã được kiểm chứng, người dẫn đường đáng tin và cam kết đạo đức chung. Tôn trọng nền tảng vững giúp tiến nhanh hơn.", rm: "Báo hiệu bạn đã vượt khỏi quy tắc cũ không còn phù hợp. Hãy giữ giá trị cốt lõi nhưng dũng cảm điều chỉnh lối mòn lỗi thời." },
    zh: { name: "V - 教皇", ez: "土 / 金牛座", uk: "傳統、導師、共同準則", rk: "質疑教條、自主獨立、跳脫框架", um: "指向經過驗證的方法、值得信賴的導師與清楚的價值共識。善用既有規範與正式承諾，能讓進展更加穩固。", rm: "顯示你正檢視不再適用的舊有規矩或外界期待。保留真正重要的原則，並有意識地調整陳舊習慣。" },
  },
  {
    suit: "Major Arcana", pos: 6, name: "VI - The Lovers", ez: "Air / Gemini",
    uk: "alignment, partnership, conscious choice", rk: "inner conflict, mismatch, avoidance",
    um: "Centers on aligning outer commitments with core personal values. Whether relational or vocational, wholehearted choosing builds genuine harmony over convenience.",
    rm: "Exposes values mismatch, hesitation before a defining decision, or agreeing out of obligation while pulled elsewhere. Clarify what matters before committing.",
    vi: { name: "VI - Đôi Tình Nhân", ez: "Khí / Song Tử", uk: "đồng điệu giá trị, gắn kết, lựa chọn tỉnh táo", rk: "mâu thuẫn nội tâm, lệch pha, né tránh chọn lựa", um: "Đặt trọng tâm vào việc chọn đúng theo giá trị cốt lõi. Dù trong tình cảm hay sự nghiệp, sự đồng thuận chân thành mang lại hài hòa bền lâu.", rm: "Phơi bày sự lệch pha giá trị, né tránh quyết định quan trọng hoặc gật đầu vì nghĩa vụ. Hãy xác định rõ điều bạn thực sự trân trọng trước khi cam kết." },
    zh: { name: "VI - 戀人", ez: "風 / 雙子座", uk: "價值一致、夥伴關係、有意識的選擇", rk: "內在衝突、價值錯位、迴避決定", um: "核心在於讓外在承諾與內在價值一致。無論感情或合作，出於真誠認同的選擇才能建立長久和諧。", rm: "揭露價值觀落差、逃避關鍵抉擇，或因人情壓力勉強答應。先釐清真正重視的標準，再給出承諾。" },
  },
  {
    suit: "Major Arcana", pos: 7, name: "VII - The Chariot", ez: "Water / Cancer",
    uk: "momentum, discipline, unified direction", rk: "wheel-spinning, forcefulness, drift",
    um: "Drives opposing impulses toward one clear destination through grit and self-mastery. Decisive focus unlocks forward movement and earned progress.",
    rm: "Flags pushing hard without clear steering, scattered goals, or aggressive impatience against closed doors. Realign priorities before accelerating.",
    vi: { name: "VII - Chiến Xa", ez: "Nước / Cự Giải", uk: "đà tiến, kỷ luật, định hướng thống nhất", rk: "mất lái, nóng vội cưỡng ép, chệch hướng", um: "Hợp nhất các động lực trái chiều để tiến về một đích rõ ràng bằng ý chí và tự chủ. Sự tập trung dứt khoát tạo nên bước tiến vững chắc.", rm: "Cảnh báo việc tăng tốc khi chưa rõ hướng đi hoặc dùng sức ép thay vì chiến lược. Hãy sắp xếp lại ưu tiên trước khi bứt phá." },
    zh: { name: "VII - 戰車", ez: "水 / 巨蟹座", uk: "推進力、自律、方向一致", rk: "空轉失控、強硬蠻幹、目標發散", um: "透過自律與明確目標整合內在矛盾的力量。果斷聚焦能帶來實質推進與憑實力贏得的突破。", rm: "提醒在方向未定前盲目加速，或因急躁硬撞關門而消耗能量。先校準優先順序，再重新發動。" },
  },
  {
    suit: "Major Arcana", pos: 8, name: "VIII - Strength", ez: "Fire / Leo",
    uk: "quiet courage, composure, endurance", rk: "self-doubt, reactivity, fatigue",
    um: "Achieves lasting influence through emotional regulation, patience, and steady warmth rather than confrontation. Meeting tension calmly dissolves resistance.",
    rm: "Indicates depleted reserves, harsh self-criticism, or reactive frustration eroding confidence. Restore inner calm before pushing outward again.",
    vi: { name: "VIII - Sức Mạnh", ez: "Lửa / Sư Tử", uk: "can đảm điềm tĩnh, tự chủ, bền bỉ", rk: "tự ti, phản ứng nóng nảy, cạn năng lượng", um: "Tạo ảnh hưởng bền vững bằng sự kiên nhẫn, điều tiết cảm xúc và lòng trắc ẩn thay vì cưỡng ép. Giữ bình tĩnh trước căng thẳng giúp hóa giải kháng cự.", rm: "Cho thấy nội lực suy giảm, tự trách gay gắt hoặc dễ nổi nóng khi áp lực dâng cao. Hãy lấy lại cân bằng nội tâm trước khi hành động." },
    zh: { name: "VIII - 力量", ez: "火 / 獅子座", uk: "沉穩勇氣、情緒穩定、韌性", rk: "自我懷疑、情緒失控、心力耗損", um: "以穩定情緒、耐心與溫和堅定換取長久影響力，而非硬碰硬。平靜面對張力往往能自然化解僵局。", rm: "指出能量偏低、嚴厲自責或容易因挫折產生防衛反應。先安頓好自身狀態，再處理外部挑戰。" },
  },
  {
    suit: "Major Arcana", pos: 9, name: "IX - The Hermit", ez: "Earth / Virgo",
    uk: "solitude, audit, inner compass", rk: "isolation, cynicism, noise overload",
    um: "Rewards deliberate quiet away from external opinions to examine what truly holds value. Clarity arrives for the next practical step rather than distant perfection.",
    rm: "Warns of cynical withdrawal, refusing useful help out of pride, or staying too busy to think clearly. Reopen selective, honest dialogue.",
    vi: { name: "IX - Ẩn Sĩ", ez: "Đất / Xử Nữ", uk: "tĩnh tại, tự soi chiếu, la bàn nội tâm", rk: "cô lập, bi quan, quá tải tiếng ồn", um: "Khuyến khích tách khỏi ồn ào bên ngoài để tự đánh giá điều thực sự quan trọng. Sự sáng tỏ sẽ chỉ ra bước đi đúng ngay trước mắt.", rm: "Cảnh báo xu hướng thu mình cực đoan, ngại nhờ hỗ trợ hoặc quá bận rộn đến mức né tránh suy ngẫm. Hãy mở lại kết nối chọn lọc." },
    zh: { name: "IX - 隱士", ez: "土 / 處女座", uk: "獨處、沉澱檢視、內在羅盤", rk: "過度孤立、憤世嫉俗、逃避思考", um: "鼓勵暫時抽離外界評價，安靜盤點真正重要的事。這份清明會照亮眼前最踏實的下一步。", rm: "警示因冷漠或倔強而拒絕有益建議，或用忙碌掩蓋內心疑問。適度重新開啟真誠且有選擇性的交流。" },
  },
  {
    suit: "Major Arcana", pos: 10, name: "X - Wheel of Fortune", ez: "Fire / Jupiter",
    uk: "turning point, cycles, timing", rk: "resistance, repeating loops, delay",
    um: "Signals shifting conditions, cyclical timing, and openings beyond rigid control. Adapt tactics swiftly while anchoring on enduring personal standards.",
    rm: "Highlights clinging to outdated plans, repeating old habits hoping for new outcomes, or temporary timing friction. Adjust posture instead of forcing speed.",
    vi: { name: "X - Vòng Quay Số Phận", ez: "Lửa / Mộc Tinh", uk: "bước ngoặt, chu kỳ, thời điểm", rk: "chống đối thay đổi, lặp lối mòn, trì hoãn", um: "Báo hiệu cục diện xoay chuyển và cơ hội mới ngoài dự tính. Hãy linh hoạt thích nghi chiến thuật trong khi vẫn giữ vững nguyên tắc cốt lõi.", rm: "Cho thấy sự níu kéo kế hoạch cũ hoặc lặp lại thói quen cũ mong kết quả khác. Hãy đổi cách tiếp cận thay vì cố thúc ép thời vận." },
    zh: { name: "X - 命運之輪", ez: "火 / 木星", uk: "轉折點、週期變化、時機", rk: "抗拒改變、重演舊循環、延遲", um: "象徵環境出現關鍵轉折與意料外的機會窗口。保持原則穩定並靈活調整做法，就能順勢掌握節奏。", rm: "顯示執著於舊計畫、重複熟悉模式卻期待不同結果，或遭遇暫時時差。適時調整方向，避免硬撐。" },
  },
  {
    suit: "Major Arcana", pos: 11, name: "XI - Justice", ez: "Air / Libra",
    uk: "accountability, fairness, clear truth", rk: "bias, avoidance, imbalance",
    um: "Centers on objective facts, cause and effect, and transparent agreements. Weigh evidence squarely, document terms clearly, and act with clean integrity.",
    rm: "Flags rationalizing unfairness, dodging accountability, procedural friction, or overly harsh self-verdicts. Re-examine the facts without defensiveness.",
    vi: { name: "XI - Công Lý", ez: "Khí / Thiên Bình", uk: "trách nhiệm, công bằng, sự thật rõ ràng", rk: "thiên vị, né tránh, mất cân bằng", um: "Đề cao sự thật khách quan, nhân quả minh bạch và thỏa thuận rõ ràng. Hãy cân nhắc bằng chứng thẳng thắn và giữ sự chính trực.", rm: "Cảnh báo việc bao biện, né tránh trách nhiệm hoặc tự phán xét quá khắc nghiệt. Hãy đối diện sự kiện khách quan không phòng thủ." },
    zh: { name: "XI - 正義", ez: "風 / 天秤座", uk: "責任感、公平、客觀真相", rk: "偏頗、迴避責任、失衡", um: "強調客觀證據、因果承擔與明確協議。釐清條件並留下清楚紀錄，誠實面對事實自然能恢復平衡。", rm: "指出為不公找藉口、逃避責任、程序摩擦，或對自己過度苛責。放下防衛心理重新核對關鍵事實。" },
  },
  {
    suit: "Major Arcana", pos: 12, name: "XII - The Hanged Man", ez: "Water / Neptune",
    uk: "pause, perspective shift, surrender", rk: "stalling, martyrdom, resistance",
    um: "Turns a voluntary pause into strategic clarity. Stepping back from brute effort exposes a simpler angle that constant pushing hides.",
    rm: "Reveals stalling out of indecision, silent martyrdom, or fighting an overdue pause until burnout hits. Name what needs release and rethink assumptions.",
    vi: { name: "XII - Người Treo Ngược", ez: "Nước / Hải Vương Tinh", uk: "tạm dừng, đổi góc nhìn, buông kiểm soát", rk: "trì trệ, hy sinh âm thầm, chống đối", um: "Biến khoảng lặng chủ động thành lợi thế nhìn nhận lại vấn đề. Ngừng dùng sức ép quen thuộc sẽ mở ra góc tiếp cận đơn giản hơn.", rm: "Phơi bày sự chần chừ kéo dài, tâm lý chịu đựng ngầm hoặc từ chối nghỉ ngơi cần thiết. Hãy nhận diện điều cần buông để đổi góc nhìn." },
    zh: { name: "XII - 吊人", ez: "水 / 海王星", uk: "暫停、轉換視角、放下執著", rk: "原地拖延、委屈犧牲、抗拒停下", um: "把主動留白轉化為洞察契機。停止用舊方式硬推，換個角度往往能看見更簡單直接的解法。", rm: "反映因猶豫而拖延、默默承擔卻心生怨懟，或抗拒必要的停頓直到疲憊不堪。先確認可以放下的執念。" },
  },
  {
    suit: "Major Arcana", pos: 13, name: "XIII - Death", ez: "Water / Scorpio",
    uk: "ending, transformation, renewal", rk: "clinging, drawn-out transition, inertia",
    um: "Closes an outlived chapter decisively so genuine renewal can start. Name clearly what is finished and allow clean transition without dragging remnants forward.",
    rm: "Points to prolonging an expired arrangement out of fear of uncertainty, or quiet internal change awaiting outward follow-through.",
    vi: { name: "XIII - Tử Thần", ez: "Nước / Bọ Cạp", uk: "khép lại, chuyển hóa, tái sinh", rk: "níu kéo, chuyển tiếp kéo dài, trì trệ", um: "Khép lại một chương đã hết thời để mở chỗ cho sự tái sinh thật sự. Hãy gọi tên rõ điều cần dừng và kết thúc gọn gàng.", rm: "Cho thấy sự níu kéo vai trò hay hoàn cảnh cũ vì sợ khoảng trống, khiến quá trình chuyển hóa bị kéo dài không cần thiết." },
    zh: { name: "XIII - 死神", ez: "水 / 天蠍座", uk: "結束、蛻變、重生", rk: "緊抓不放、拖長過渡期、停滯", um: "乾脆地結束已走到盡頭的階段，為真正的更新騰出空間。坦誠面對該告一段落的人事物，才能迎來新局。", rm: "指出因害怕空白而延後必要告別，或內在已完成轉變卻尚未落實到外在行動上。" },
  },
  {
    suit: "Major Arcana", pos: 14, name: "XIV - Temperance", ez: "Fire / Sagittarius",
    uk: "balance, pacing, synthesis", rk: "extremes, impatience, excess",
    um: "Blends contrasting priorities into a steady, sustainable rhythm. Iterative calibration and patient diplomacy outperform dramatic swings.",
    rm: "Warns against all-or-nothing swings, impatience with gradual progress, or mixing mismatched commitments without margin.",
    vi: { name: "XIV - Điều Độ", ez: "Lửa / Nhân Mã", uk: "cân bằng, điều tiết nhịp độ, hòa hợp", rk: "cực đoan, nóng vội, quá tải", um: "Kết hợp các ưu tiên khác nhau thành nhịp điệu bền vững. Điều chỉnh từng bước kiên nhẫn hiệu quả hơn những cú bứt phá cực đoan.", rm: "Cảnh báo lối sống hoặc quyết định cực đoan, thiếu kiên nhẫn với tiến trình tự nhiên và xếp lịch thiếu khoảng thở." },
    zh: { name: "XIV - 節制", ez: "火 / 射手座", uk: "平衡、掌握節奏、調和整合", rk: "極端擺盪、急躁、過度消耗", um: "將不同優先事項調和為可長可久的節奏。循序漸進的校準與耐心溝通，遠勝劇烈的極端選擇。", rm: "提醒注意非黑即白的衝動、對慢進度失去耐心，或同時塞入太多不相容的任務而缺乏緩衝。" },
  },
  {
    suit: "Major Arcana", pos: 15, name: "XV - The Devil", ez: "Earth / Capricorn",
    uk: "attachment, compulsion, loose chains", rk: "liberation, candor, breaking habits",
    um: "Exposes hooks of habit, fear, status, or obligation that masquerade as traps. The leverage to step back already exists once named honestly.",
    rm: "Marks growing honesty about an unhealthy tether and testing concrete ways to reclaim autonomy, though lingering denial may still require vigilance.",
    vi: { name: "XV - Ác Quỷ", ez: "Đất / Ma Kết", uk: "ràng buộc, thói quen ám ảnh, xiềng lỏng", rk: "giải thoát, tỉnh ngộ, phá vỡ lối mòn", um: "Phơi bày những ràng buộc do thói quen, nỗi sợ hay sĩ diện tạo nên. Khi gọi tên thẳng thắn, bạn sẽ thấy lối thoát vẫn nằm trong tầm tay.", rm: "Đánh dấu khoảnh khắc nhận diện rõ sự lệ thuộc và bắt đầu giành lại quyền tự chủ qua từng hành động cụ thể." },
    zh: { name: "XV - 惡魔", ez: "土 / 摩羯座", uk: "執著、成癮模式、鬆動的鎖鏈", rk: "掙脫束縛、看清真相、重建自主", um: "揭露恐懼、習慣、面子或利益交換如何讓你誤以為無路可退。其實只要誠實點破代價，主動權仍在手中。", rm: "代表開始看清不健康的依附並嘗試收回自主權；同時留意殘留的自我安慰或慣性反彈。" },
  },
  {
    suit: "Major Arcana", pos: 16, name: "XVI - The Tower", ez: "Fire / Mars",
    uk: "disruption, truth shock, reset", rk: "delayed overhaul, inner shift, denial",
    um: "Shatters brittle assumptions or fragile structures that could no longer hold. Clear what collapsed quickly and build strictly on durable fact.",
    rm: "Flags patching cracks on an overdue overhaul, or experiencing a private shift in worldview without visible outer upheaval.",
    vi: { name: "XVI - Tòa Tháp", ez: "Lửa / Hỏa Tinh", uk: "biến cố, sự thật bộc lộ, tái thiết", rk: "trì hoãn đại tu, rung chuyển nội tâm, phủ nhận", um: "Phá vỡ những giả định mong manh không còn bền vững. Sau cú sốc, hãy tập trung vào nền tảng thật còn đứng vững để xây lại chắc chắn hơn.", rm: "Cảnh báo việc vá víu tạm bợ thay vì cải tổ tận gốc, hoặc báo hiệu sự thay đổi nhận thức mạnh mẽ diễn ra lặng lẽ bên trong." },
    zh: { name: "XVI - 高塔", ez: "火 / 火星", uk: "劇變衝擊、真相揭露、重新建立", rk: "延遲整修、內在重組、逃避現實", um: "擊碎早已不堪負荷的脆弱假象與失衡結構。震盪過後，直接以真實穩固的事實為地基重建新局。", rm: "指出試圖用小修小補拖延必要的徹底重整，或這場價值觀衝擊主要發生在內在而非外部。" },
  },
  {
    suit: "Major Arcana", pos: 17, name: "XVII - The Star", ez: "Air / Aquarius",
    uk: "renewal, clarity, quiet hope", rk: "discouragement, fatigue, self-doubt",
    um: "Restores steady faith, authenticity, and long-horizon perspective after disruption. Consistent quiet care rebuilds momentum without needing dramatic rescue.",
    rm: "Signals temporary discouragement or perfectionism dimming optimism. Reconnect with unadorned sincerity and manageable restorative habits.",
    vi: { name: "XVII - Ngôi Sao", ez: "Khí / Bảo Bình", uk: "hồi phục, sáng rõ, hy vọng bền bỉ", rk: "nản lòng, mệt mỏi, tự nghi ngờ", um: "Mang lại sự chữa lành lặng lẽ, tính chân thật và tầm nhìn dài hạn sau biến động. Kiên trì nuôi dưỡng từng ngày giúp niềm tin vững trở lại.", rm: "Cho thấy sự chùng xuống tạm thời hoặc chủ nghĩa hoàn hảo làm mờ hy vọng. Hãy quay về những thói quen phục hồi giản dị." },
    zh: { name: "XVII - 星星", ez: "風 / 水瓶座", uk: "修復更新、清朗視野、穩定希望", rk: "氣餒、倦怠、失去方向感", um: "在震盪之後帶來平靜修復、真誠感與長遠視角。無需戲劇性逆轉，持續溫和的調整便能重建動能。", rm: "反映暫時性的失落或過度完美主義削弱信心。回到坦誠且可執行的小習慣，慢慢恢復能量。" },
  },
  {
    suit: "Major Arcana", pos: 18, name: "XVIII - The Moon", ez: "Water / Pisces",
    uk: "uncertainty, intuition, hidden layers", rk: "clearing fog, anxiety, denial",
    um: "Highlights incomplete information, strong intuition, and fear-driven projections. Verify assumptions calmly before making irreversible commitments.",
    rm: "Signals fog gradually clearing as motives surface, or lingering anxiety needing honest daylight checks rather than suppression.",
    vi: { name: "XVIII - Mặt Trăng", ez: "Nước / Song Ngư", uk: "mơ hồ, trực giác, tầng ẩn sâu", rk: "màn sương tan, lo âu, né tránh", um: "Nhấn mạnh thông tin còn thiếu và xu hướng suy diễn do lo lắng. Hãy tôn trọng trực giác nhưng luôn kiểm chứng bằng chứng trước quyết định lớn.", rm: "Báo hiệu sự thật đang dần sáng tỏ, hoặc nỗi lo bị dồn nén cần được nhìn thẳng dưới ánh sáng thực tế." },
    zh: { name: "XVIII - 月亮", ez: "水 / 雙魚座", uk: "不確定性、直覺、潛意識訊號", rk: "迷霧散去、焦慮、逃避真相", um: "凸顯資訊尚不完整，以及恐懼投射放大的錯覺。在做出不可逆決定前，先尊重直覺並溫和核對客觀事實。", rm: "表示模糊地帶正逐漸明朗、隱藏動機浮現，或提醒直視壓抑已久的不安，別靠猜測下結論。" },
  },
  {
    suit: "Major Arcana", pos: 19, name: "XIX - The Sun", ez: "Fire / Sun",
    uk: "clarity, vitality, earned success", rk: "dimmed energy, delay, ego",
    um: "Delivers candid clarity, vitality, warmth, and visible progress. Straightforward transparency multiplies goodwill and resolves lingering doubt.",
    rm: "Points to temporary clouds, burnout from performing positivity, or letting pride obscure a genuinely favorable path.",
    vi: { name: "XIX - Mặt Trời", ez: "Lửa / Mặt Trời", uk: "rõ ràng, sinh lực, thành quả xứng đáng", rk: "giảm nhiệt, chậm trễ nhẹ, cái tôi", um: "Đem lại sự minh bạch, sức sống dồi dào và tiến triển rõ rệt. Sự thẳng thắn cởi mở giúp xua tan hoài nghi và nhân đôi động lực.", rm: "Chỉ ra mây mờ tạm thời, mệt mỏi vì cố tỏ ra tích cực hoặc cái tôi che lấp niềm vui đơn giản." },
    zh: { name: "XIX - 太陽", ez: "火 / 太陽", uk: "明朗、活力、水到渠成", rk: "熱情暫減、小幅延遲、自我執著", um: "帶來坦蕩的清晰度、充沛活力與可見成果。真誠直接的溝通能迅速化解猜疑並放大正向動能。", rm: "多半只是暫時陰霾、勉強維持樂觀的疲憊，或面子問題遮蔽了原本順利的局勢。" },
  },
  {
    suit: "Major Arcana", pos: 20, name: "XX - Judgement", ez: "Fire / Pluto",
    uk: "awakening, reckoning, clear call", rk: "self-reproach, doubt, delay",
    um: "Calls for truthful evaluation, releasing past regret, and answering an unmistakable next vocation. Integration turns history into forward conviction.",
    rm: "Shows lingering self-judgment or postponing a verdict that inner clarity has already reached. Release old verdicts and act cleanly.",
    vi: { name: "XX - Phán Xét", ez: "Lửa / Diêm Vương Tinh", uk: "thức tỉnh, tổng kết, tiếng gọi rõ ràng", rk: "tự trách, nghi ngờ, trì hoãn quyết định", um: "Kêu gọi nhìn nhận thẳng thắn quá khứ, buông tiếc nuối và bước theo hướng đi mới đã rõ rệt. Bài học cũ trở thành nền tảng tự tin.", rm: "Cho thấy sự tự phán xét kéo dài hoặc trì hoãn một quyết định bạn vốn đã biết rõ câu trả lời." },
    zh: { name: "XX - 審判", ez: "火 / 冥王星", uk: "覺醒、總結清算、明確召喚", rk: "自責、遲疑、逃避抉擇", um: "邀請你誠實檢視過往、放下懊悔，並回應已經清晰的內在召喚。整合經驗後，能更堅定邁入新章節。", rm: "指出反覆苛責自己，或明知答案卻拖延執行。放下舊包袱，乾脆做出決定。" },
  },
  {
    suit: "Major Arcana", pos: 21, name: "XXI - The World", ez: "Earth / Saturn",
    uk: "completion, mastery, integration", rk: "loose ends, delay, reluctance",
    um: "Crowns completion, earned mastery, and coherent synthesis at the close of a cycle. Close remaining threads cleanly before launching the next arc.",
    rm: "Indicates a nearly finished goal missing one final concrete detail, or delaying closure that is already ready internally.",
    vi: { name: "XXI - Thế Giới", ez: "Đất / Thổ Tinh", uk: "hoàn tất, thành thạo, trọn vẹn", rk: "việc dang dở, chậm khép lại, chần chừ", um: "Đánh dấu sự hoàn tất, tích hợp kinh nghiệm và thành tựu cuối một chu kỳ lớn. Hãy khép lại gọn gàng để đón hành trình mới.", rm: "Cho thấy mục tiêu gần chạm đích nhưng còn thiếu một bước hoàn thiện nhỏ hoặc sự ngần ngại khi khép lại chương cũ." },
    zh: { name: "XXI - 世界", ez: "土 / 土星", uk: "圓滿完成、精通整合、新循環起點", rk: "收尾未完、延遲、不願結案", um: "象徵大週期的圓滿整合與實力累積。妥善收束所有細節並肯定既有成果，便能輕裝迎接下一階段。", rm: "代表距離終點只差最後一塊拼圖，或因猶豫而遲遲未正式宣告階段結束。" },
  },
];

const WANDS = [
  {
    pos: 1, name: "Ace of Wands", ez: "Fire / Root of Fire",
    uk: "creative spark, initiative, ignition", rk: "stalled start, scattered energy, hesitation",
    um: "Delivers raw creative ignition and bold urge to begin. Capture momentum early with one tangible first step before enthusiasm cools.",
    rm: "Points to hesitant starts, scattered sparks, or chasing novelty without clear intention. Reconnect with what genuinely energizes you.",
    vi: { name: "Át Gậy", ez: "Lửa / Gốc của Lửa", uk: "tia sáng sáng tạo, chủ động, khởi phát", rk: "khởi đầu chậm, phân tán, do dự", um: "Mang đến nguồn cảm hứng mạnh mẽ và thôi thúc bắt đầu ngay. Hãy nắm bắt đà bằng một bước hành động cụ thể trước khi nhiệt huyết nguội đi.", rm: "Cho thấy sự chần chừ, ý tưởng phân tán hoặc thiếu định hướng rõ ràng. Hãy quay về điều thực sự khơi dậy động lực của bạn." },
    zh: { name: "權杖王牌", ez: "火 / 火元素之根", uk: "靈感火花、主動啟動、衝勁", rk: "啟動受阻、熱情分散、猶豫", um: "帶來純粹的行動衝勁與創意起點。趁熱度仍在時立刻做出一個具體第一步，把火花轉成實際進展。", rm: "顯示開局猶豫、念頭分散或只追逐新鮮感卻缺少主軸。先找回真正令你燃起熱情的目標。" },
  },
  {
    pos: 2, name: "Two of Wands", ez: "Fire / Mars in Aries",
    uk: "planning, horizon, expansion choice", rk: "comfort trap, over-planning, hesitation",
    um: "Holds strategic foresight between staying safe and expanding outward. Set a clear destination and move past abstract speculation.",
    rm: "Warns of hiding behind endless planning out of fear of leaving familiar ground. Test one concrete step beyond comfort.",
    vi: { name: "Hai Gậy", ez: "Lửa / Hỏa Tinh tại Bạch Dương", uk: "hoạch định, tầm nhìn, lựa chọn mở rộng", rk: "vùng an toàn, lên kế hoạch quá mức, do dự", um: "Đứng giữa sự an toàn quen thuộc và cơ hội mở rộng tầm vóc. Hãy chốt hướng đi cụ thể thay vì chỉ suy tính trên giấy.", rm: "Cảnh báo việc trốn sau kế hoạch hoàn hảo vì ngại rời vùng an toàn. Hãy thử một bước thực tế ra ngoài giới hạn cũ." },
    zh: { name: "權杖二", ez: "火 / 火星在牡羊座", uk: "規劃、遠景、擴張抉擇", rk: "留戀舒適圈、過度空想、猶豫", um: "站在穩固基礎上評估留守或向外拓展的藍圖。明確選定方向，才能從構想真正跨入執行。", rm: "提醒避免因害怕離開舒適圈而陷入無止盡規劃。挑選一個小範圍測試，開始驗證想法。" },
  },
  {
    pos: 3, name: "Three of Wands", ez: "Fire / Sun in Aries",
    uk: "expansion, early returns, foresight", rk: "delays, playing small, impatience",
    um: "Early groundwork is already in motion across wider horizons. Maintain steady patience while tracking incoming partnerships or returns.",
    rm: "Signals slower-than-expected progress or retreating to smaller ambitions after a strong start. Adjust timelines without abandoning scope.",
    vi: { name: "Ba Gậy", ez: "Lửa / Mặt Trời tại Bạch Dương", uk: "mở rộng, tín hiệu đầu tiên, tầm nhìn xa", rk: "trì hoãn, thu mình, thiếu kiên nhẫn", um: "Những bước chuẩn bị đầu tiên đang bắt đầu tạo đà vươn xa. Hãy kiên nhẫn theo dõi kết quả và sẵn sàng đón cơ hội hợp tác mới.", rm: "Báo hiệu tiến độ chậm hơn kỳ vọng hoặc tâm lý thu hẹp mục tiêu sớm. Hãy điều chỉnh mốc thời gian thay vì bỏ cuộc." },
    zh: { name: "權杖三", ez: "火 / 太陽在牡羊座", uk: "擴展、初步成果、前瞻視野", rk: "延遲、格局保守、急躁", um: "前期布局已開始發酵，更寬廣的合作與回報正在路上。保持遠見與耐心，持續追蹤進展。", rm: "顯示回報慢於預期，或在起跑順利後反而退縮保守。彈性修正時程，不必急著縮減合理目標。" },
  },
  {
    pos: 4, name: "Four of Wands", ez: "Fire / Venus in Aries",
    uk: "milestone, celebration, stability", rk: "private joy, friction, unfinished base",
    um: "Celebrates a genuine milestone and supportive communal anchor. Pause to acknowledge earned stability before raising the next target.",
    rm: "Indicates quiet progress celebrated privately or minor domestic/team friction needing care before full harmony settles.",
    vi: { name: "Bốn Gậy", ez: "Lửa / Kim Tinh tại Bạch Dương", uk: "cột mốc, ăn mừng, ổn định", rk: "niềm vui riêng tư, trục trặc nhỏ, chưa trọn vẹn", um: "Đánh dấu một cột mốc đáng ghi nhận và nền tảng gắn kết vững vàng. Hãy dừng lại trân trọng thành quả trước khi chạy tiếp.", rm: "Cho thấy thành công diễn ra kín đáo hơn mong đợi hoặc có chút xáo trộn cần hàn gắn trong gia đình, đội nhóm." },
    zh: { name: "權杖四", ez: "火 / 金星在牡羊座", uk: "里程碑、慶祝、穩定根基", rk: "低調喜悅、小摩擦、尚未安頓", um: "值得肯定的階段成果與穩固支持系統。在設定下一個目標前，先停下來好好感受與感謝目前進度。", rm: "代表成果較私密低調，或團隊與家中仍有細節摩擦需要先協調，才能真正安心。" },
  },
  {
    pos: 5, name: "Five of Wands", ez: "Fire / Saturn in Leo",
    uk: "competition, friction, sparring", rk: "avoidance, exhaustion, resolution",
    um: "Reflects noisy competing agendas testing ideas under pressure. Clarify shared rules so healthy debate sharpens quality instead of wasting energy.",
    rm: "Points to tiring petty conflict, finally stepping out of rivalry, or suppressing honest disagreement for fragile peace.",
    vi: { name: "Năm Gậy", ez: "Lửa / Thổ Tinh tại Sư Tử", uk: "cạnh tranh, va chạm, cọ xát", rk: "né tránh xung đột, kiệt sức, hạ nhiệt", um: "Phản ánh nhiều quan điểm trái chiều va chạm ồn ào. Hãy đặt luật chơi chung để tranh luận giúp nâng cao chất lượng thay vì phí sức.", rm: "Chỉ ra mệt mỏi vì tranh cãi vặt, chọn rút lui hoặc đang dồn nén bất đồng cần thiết để giữ hòa khí giả tạo." },
    zh: { name: "權杖五", ez: "火 / 土星在獅子座", uk: "競爭、意見摩擦、激盪", rk: "迴避衝突、消耗疲憊、停戰整合", um: "反映多方立場碰撞與良性競爭。先訂出清楚規則，讓討論聚焦於優化方案而非無謂內耗。", rm: "表示對無意義爭執感到疲憊並開始抽身，或過度壓抑必要異議導致問題被暫時掩蓋。" },
  },
  {
    pos: 6, name: "Six of Wands", ez: "Fire / Jupiter in Leo",
    uk: "recognition, victory, momentum", rk: "delayed credit, ego, doubt",
    um: "Brings earned visibility, restored confidence, and support rallying around clear accomplishment. Stay focused on steady work past applause.",
    rm: "Warns of private self-doubt under praise, overlooked credit, or chasing external validation over meaningful substance.",
    vi: { name: "Sáu Gậy", ez: "Lửa / Mộc Tinh tại Sư Tử", uk: "công nhận, chiến thắng, tự tin", rk: "chậm ghi nhận, cái tôi, tự nghi ngờ", um: "Mang lại sự ghi nhận xứng đáng và làn sóng ủng hộ cho nỗ lực bền bỉ. Hãy đón nhận tự hào nhưng giữ vững chiều sâu công việc.", rm: "Cảnh báo cảm giác thiếu được công nhận, tự nghi ngờ ngầm hoặc chạy theo tán thưởng bề ngoài." },
    zh: { name: "權杖六", ez: "火 / 木星在獅子座", uk: "肯定、勝利、信心回升", rk: "延遲肯定、面子問題、自我懷疑", um: "象徵憑努力贏得的能見度與支持。坦然接納榮譽，同時把注意力放回接下來持續的貢獻。", rm: "提醒注意功勞被忽略、外在掌聲掩蓋內在不安，或過度追逐表面認可而偏離本質。" },
  },
  {
    pos: 7, name: "Seven of Wands", ez: "Fire / Mars in Leo",
    uk: "perseverance, defense, boundaries", rk: "overwhelm, yielding, burnout",
    um: "Holds hard-won high ground under competing pressure. Stand firm on core principles while choosing battles strategically.",
    rm: "Flags fatigue from constant defensiveness, feeling outnumbered, or protecting positions that no longer serve real goals.",
    vi: { name: "Bảy Gậy", ez: "Lửa / Hỏa Tinh tại Sư Tử", uk: "kiên định, bảo vệ lập trường, ranh giới", rk: "quá tải, nhượng bộ sớm, kiệt sức", um: "Giữ vững vị thế trước áp lực cạnh tranh. Hãy bảo vệ nguyên tắc cốt lõi nhưng chọn lọc trận chiến thật sự đáng công.", rm: "Báo hiệu mệt mỏi vì luôn ở thế phòng thủ hoặc cố giữ lập trường không còn mang lại giá trị." },
    zh: { name: "權杖七", ez: "火 / 火星在獅子座", uk: "堅守立場、防衛、界線", rk: "疲於應戰、輕易退讓、耗竭", um: "在壓力下守住得來不易的位置。堅定捍衛核心原則，但有策略地分辨哪些爭議值得回應。", rm: "顯示長期處於防守狀態導致疲憊，或執著於已不再重要的小戰場。" },
  },
  {
    pos: 8, name: "Eight of Wands", ez: "Fire / Mercury in Sagittarius",
    uk: "speed, messages, rapid flow", rk: "mixed signals, snags, impatience",
    um: "Accelerates communication, travel, and decisive convergence once friction clears. Respond cleanly and act while momentum stays open.",
    rm: "Highlights schedule snags, rushed communication causing confusion, or frustration during an unexpected pause.",
    vi: { name: "Tám Gậy", ez: "Lửa / Thủy Tinh tại Nhân Mã", uk: "tốc độ, tin tức, dòng chảy nhanh", rk: "nhầm lẫn thông tin, vướng lịch trình, sốt ruột", um: "Đẩy nhanh tiến độ công việc, tin tức và di chuyển khi rào cản đã gỡ bỏ. Hãy phản hồi dứt khoát khi cơ hội đang mở.", rm: "Cảnh báo trục trặc lịch trình, thông điệp hiểu sai do vội vàng hoặc cảm giác sốt ruột khi bị chững lại." },
    zh: { name: "權杖八", ez: "火 / 水星在射手座", uk: "加速、訊息往來、順暢推進", rk: "訊號混亂、延誤卡頓、急躁", um: "阻礙清除後，進度、溝通與行程快速匯合。把握暢通窗口，清楚且即時地回應關鍵事項。", rm: "反映溝通誤會、行程卡關，或因急著搶快而忽略確認細節。" },
  },
  {
    pos: 9, name: "Nine of Wands", ez: "Fire / Moon in Sagittarius",
    uk: "resilience, endurance, caution", rk: "hypervigilance, fatigue, quitting early",
    um: "Marks battle-tested persistence close to completion. Pace your remaining energy, honor healthy boundaries, and prepare calmly for the final stretch.",
    rm: "Shows exhaustion turning into mistrust, refusing practical help, or giving up right before crossing the line.",
    vi: { name: "Chín Gậy", ez: "Lửa / Mặt Trăng tại Nhân Mã", uk: "bền bỉ, kiên cường, cảnh giác", rk: "đa nghi, kiệt lực, bỏ cuộc sớm", um: "Đề cao sức chịu đựng đã qua thử thách khi đích đến đã gần. Hãy phân bổ sức lực hợp lý và giữ ranh giới cho chặng nước rút.", rm: "Cảnh báo mệt mỏi dẫn tới đa nghi, ngại nhờ giúp đỡ hoặc buông tay ngay trước khi hoàn thành." },
    zh: { name: "權杖九", ez: "火 / 月亮在射手座", uk: "韌性、耐力、審慎防備", rk: "過度戒心、筋疲力盡、過早放棄", um: "歷經考驗後依然守住陣地，離完成比感覺上更近。妥善調配剩餘精力，穩健走完最後一哩。", rm: "指出疲憊演變成過度防備、拒絕支援，或在即將收成前過早退場。" },
  },
  {
    pos: 10, name: "Ten of Wands", ez: "Fire / Saturn in Sagittarius",
    uk: "overload, duty, heavy burden", rk: "delegation, release, collapse risk",
    um: "Flags unsustainable solo burden obscuring clear vision. Audit obligations closely and trim lower-yield load before stamina breaks.",
    rm: "Signals learning to delegate, releasing tasks never meant for you, or approaching collapse if nothing changes.",
    vi: { name: "Mười Gậy", ez: "Lửa / Thổ Tinh tại Nhân Mã", uk: "quá tải, trách nhiệm, gánh nặng", rk: "ủy quyền, buông bớt, nguy cơ kiệt sức", um: "Cảnh báo việc ôm đồm quá nhiều khiến tầm nhìn bị che khuất. Hãy rà soát và cắt giảm những nghĩa vụ kém hiệu quả ngay.", rm: "Khuyến khích chia sẻ công việc, buông bỏ trách nhiệm không thuộc về bạn trước khi cơ thể và tinh thần sụp đổ." },
    zh: { name: "權杖十", ez: "火 / 土星在射手座", uk: "超載、重擔、責任壓力", rk: "學會放手、分工、崩潰風險", um: "提醒獨力扛下過多事務已遮蔽前方視野。立刻盤點清單，刪減或轉交低優先義務。", rm: "表示開始卸下不屬於自己的包袱，或警告若再不調整分配，將面臨過度耗竭。" },
  },
  {
    pos: 11, name: "Page of Wands", ez: "Earth of Fire",
    uk: "curiosity, creative news, exploration", rk: "restlessness, false start, shyness",
    um: "Channels unguarded curiosity, bold experiments, and fresh creative news. Treat early attempts as learning loops rather than final exams.",
    rm: "Points to abandoned sparks, restless distraction, or self-consciousness silencing a promising idea too early.",
    vi: { name: "Tiểu Đồng Gậy", ez: "Đất của Lửa", uk: "tò mò, tin mới sáng tạo, khám phá", rk: "bồn chồn, bỏ dở, rụt rè", um: "Mang tinh thần khám phá cởi mở, tin tức mới mẻ và hứng thú thử nghiệm. Hãy xem bước đầu như trải nghiệm học hỏi.", rm: "Cho thấy dễ chán nản bỏ ngang, thiếu kiên nhẫn theo đuổi hoặc ngại thể hiện ý tưởng mới." },
    zh: { name: "權杖侍者", ez: "火之土", uk: "好奇心、創意消息、探索精神", rk: "三分鐘熱度、心浮氣躁、膽怯", um: "帶來開放的探索態度與令人振奮的新點子。把初期嘗試當成實驗回饋，比追求一次完美更有效。", rm: "顯示創意容易半途而廢、焦躁分心，或因太在意眼光而壓抑值得測試的想法。" },
  },
  {
    pos: 12, name: "Knight of Wands", ez: "Fire of Fire",
    uk: "bold drive, urgency, adventure", rk: "recklessness, hot temper, inconsistency",
    um: "Propels decisive movement and fearless momentum that breaks stagnation. Pair bold drive with one clear target.",
    rm: "Warns of impulsive leaps without logistics, fiery impatience, or chasing excitement while leaving work unfinished.",
    vi: { name: "Kỵ Sĩ Gậy", ez: "Lửa của Lửa", uk: "bứt phá, nhiệt huyết, phiêu lưu", rk: "bốc đồng, nóng nảy, thiếu ổn định", um: "Tạo xung lực táo bạo giúp phá vỡ sự trì trệ nhanh chóng. Hãy hướng ngọn lửa đó vào một mục tiêu rõ ràng.", rm: "Cảnh báo hành động hấp tấp thiếu kế hoạch, phản ứng nóng giận hoặc bỏ dở khi hết hào hứng." },
    zh: { name: "權杖騎士", ez: "火之火", uk: "衝鋒動能、果敢、冒險精神", rk: "魯莽躁進、脾氣火爆、後繼無力", um: "具備強大爆發力，能迅速打破沉悶停滯。為這股衝勁鎖定單一目標，行動力就能轉為真實成果。", rm: "警示缺乏規劃的衝動跳躍、情緒化衝突，或只顧追求刺激而留下未完成的攤子。" },
  },
  {
    pos: 13, name: "Queen of Wands", ez: "Water of Fire",
    uk: "confidence, warmth, charisma", rk: "insecurity, reactivity, control",
    um: "Radiates magnetic warmth, grounded courage, and creative self-trust. Authentic presence inspires allies without forcing compliance.",
    rm: "Indicates dimmed confidence, defensive jealousy, or anxious over-control when boundaries feel unsettled.",
    vi: { name: "Hoàng Hậu Gậy", ez: "Nước của Lửa", uk: "tự tin, ấm áp, sức hút", rk: "bất an, phản ứng gắt, muốn kiểm soát", um: "Toát lên sự tự tin ấm áp, sáng tạo và bản lĩnh vững vàng. Sự chân thành tự nhiên thu hút sự hợp tác bền lâu.", rm: "Cho thấy sự tụt giảm tự tin, ghen tỵ phòng vệ hoặc kiểm soát gắt gao khi ranh giới bị lung lay." },
    zh: { name: "權杖皇后", ez: "火之水", uk: "自信、溫暖、感染力", rk: "不安、嫉妒防衛、強勢掌控", um: "展現兼具熱情與穩度的魅力與創造自信。真誠從容的姿態更能自然凝聚他人支持。", rm: "指出信心動搖、比較心作祟，或在界線受威脅時轉為急躁控制。" },
  },
  {
    pos: 14, name: "King of Wands", ez: "Air of Fire",
    uk: "vision, leadership, integrity", rk: "domineering ego, haste, poor follow-through",
    um: "Guides ambitious vision with strategic courage and trustworthy follow-through. Real leadership rallies teams around shared purpose.",
    rm: "Warns of impulsive overreach, imposing unilateral verdicts, or letting ego outrun active listening and patience.",
    vi: { name: "Quốc Vương Gậy", ez: "Khí của Lửa", uk: "tầm nhìn, lãnh đạo, chính trực", rk: "áp đặt, nóng vội, thiếu kiên nhẫn", um: "Dẫn dắt tầm nhìn lớn bằng bản lĩnh chiến lược và sự nhất quán. Lãnh đạo vững tạo động lực thay vì áp lực.", rm: "Cảnh báo sự độc đoán, quyết định vội vì cái tôi hoặc bỏ quên việc lắng nghe đội ngũ." },
    zh: { name: "權杖國王", ez: "火之風", uk: "遠見、領導力、誠信擔當", rk: "專斷強勢、急躁冒進、忽略傾聽", um: "以策略與勇氣落實宏大願景，並以行動兌現承諾。真正的影響力來自清晰方向而非壓迫。", rm: "提醒防範獨斷霸道、自我膨脹或過度急切，應重新補上耐心與協作傾聽。" },
  },
];

const CUPS = [
  {
    pos: 1, name: "Ace of Cups", ez: "Water / Root of Water",
    uk: "emotional renewal, openness, intuition", rk: "guarded heart, fatigue, blocked flow",
    um: "Opens a genuine channel of empathy, affection, intuition, or creative tenderness. Receive the opening gently before rushing to label outcomes.",
    rm: "Signals emotional fatigue, guarded walls, or difficulty receiving kindness. Prioritize quiet self-compassion first.",
    vi: { name: "Át Cốc", ez: "Nước / Gốc của Nước", uk: "tái tạo cảm xúc, cởi mở, trực giác", rk: "khép lòng, mệt mỏi cảm xúc, tắc nghẽn", um: "Mở ra dòng chảy chân thành của yêu thương, thấu cảm và sáng tạo. Hãy đón nhận nhẹ nhàng thay vì vội ép kết quả.", rm: "Cho thấy sự mỏi mệt hoặc phòng vệ khiến bạn khó mở lòng đón nhận. Hãy ưu tiên dịu dàng với chính mình trước." },
    zh: { name: "聖杯王牌", ez: "水 / 水元素之根", uk: "情感更新、敞開、直覺湧現", rk: "心防緊閉、情緒疲乏、表達受阻", um: "開啟真誠的愛意、共感與創意流動。先溫柔接住這份情感契機，不必急於定義結果。", rm: "顯示情緒倦怠或防備心較重，難以接收善意。先給自己空間修復與安撫。" },
  },
  {
    pos: 2, name: "Two of Cups", ez: "Water / Venus in Cancer",
    uk: "reciprocity, partnership, harmony", rk: "imbalance, miscommunication, distance",
    um: "Reflects mutual respect, balanced give-and-take, and sincere alignment between two parties. Agreements built here favor real equality.",
    rm: "Points to one-sided effort, unspoken hurt, or misaligned expectations cooling trust. Rebalance dialogue candidly.",
    vi: { name: "Hai Cốc", ez: "Nước / Kim Tinh tại Cự Giải", uk: "đối ứng, đồng hành, hài hòa", rk: "lệch cân bằng, hiểu lầm, xa cách", um: "Phản ánh sự tôn trọng ngang hàng, sẻ chia hai chiều và kết nối chân thành trong tình cảm lẫn hợp tác.", rm: "Cảnh báo sự cho nhận lệch pha, tổn thương chưa nói ra hoặc kỳ vọng không đồng bộ." },
    zh: { name: "聖杯二", ez: "水 / 金星在巨蟹座", uk: "互惠、夥伴默契、和諧連結", rk: "付出失衡、溝通錯頻、疏離", um: "代表彼此尊重、平等互惠且真誠共振的關係或合作。以對等條件建立的約定最能長久。", rm: "指出單方面付出、未說破的委屈或期待落差，建議坦誠校準溝通。" },
  },
  {
    pos: 3, name: "Three of Cups", ez: "Water / Mercury in Cancer",
    uk: "camaraderie, celebration, support", rk: "social fatigue, gossip, exclusion",
    um: "Celebrates trusted friendships, creative collaboration, and shared joy. Lean into supportive community rather than carrying everything solo.",
    rm: "Flags overindulgence, gossip, third-party friction, or needing quiet downtime with a smaller inner circle.",
    vi: { name: "Ba Cốc", ez: "Nước / Thủy Tinh tại Cự Giải", uk: "tình bạn, chia vui, hỗ trợ", rk: "mệt mỏi giao tiếp, thị phi, lạc lõng", um: "Đề cao tình bạn chân thành, hợp tác vui vẻ và sự nâng đỡ từ cộng đồng đáng tin cậy.", rm: "Cảnh báo thị phi, quá đà trong tiệc tùng hoặc cảm giác cần thu hẹp vòng giao tiếp để nghỉ ngơi." },
    zh: { name: "聖杯三", ez: "水 / 水星在巨蟹座", uk: "情誼、慶祝、社群支持", rk: "社交疲憊、流言摩擦、疏離感", um: "慶祝真摯友誼、團隊共創與彼此扶持的喜悅。適時借助可靠夥伴的力量。", rm: "提醒注意八卦誤解、過度應酬或三角干擾，也可選擇回到較小且安心的圈子靜養。" },
  },
  {
    pos: 4, name: "Four of Cups", ez: "Water / Moon in Cancer",
    uk: "apathy, reflection, overlooked offer", rk: "re-engagement, awareness, curiosity",
    um: "Shows emotional numbness or fixation on past letdowns hiding a quiet offer right beside you. Step back thoughtfully without shutting down.",
    rm: "Signals waking from stagnation, noticing fresh possibilities, and choosing active re-engagement.",
    vi: { name: "Bốn Cốc", ez: "Nước / Mặt Trăng tại Cự Giải", uk: "thờ ơ, suy tư, bỏ lỡ cơ hội", rk: "tỉnh thức, quay lại tương tác, tò mò mới", um: "Cho thấy tâm trạng chững lại hoặc mãi nhìn vào thất vọng cũ mà bỏ qua cơ hội mới ngay bên cạnh.", rm: "Báo hiệu bạn bắt đầu thoát khỏi sự trì trệ, nhìn thấy khả năng mới và sẵn sàng kết nối lại." },
    zh: { name: "聖杯四", ez: "水 / 月亮在巨蟹座", uk: "倦怠冷感、沉思、忽略新機會", rk: "重新投入、覺察甦醒、恢復好奇", um: "指出因失望或疲乏而對眼前新機會視而不見。靜思無妨，但別讓封閉擋住實際選項。", rm: "象徵走出停滯低潮，開始看見新的可能性並願意重新參與互動。" },
  },
  {
    pos: 5, name: "Five of Cups", ez: "Water / Mars in Scorpio",
    uk: "grief, regret, real loss", rk: "acceptance, recovery, perspective",
    um: "Honors genuine sorrow over loss while reminding you intact support still stands behind you. Grieve honestly without erasing remaining assets.",
    rm: "Indicates turning toward acceptance, forgiving past missteps, and shifting energy toward what remains salvageable.",
    vi: { name: "Năm Cốc", ez: "Nước / Hỏa Tinh tại Bọ Cạp", uk: "buồn đau, tiếc nuối, mất mát", rk: "chấp nhận, hồi phục, mở hướng mới", um: "Tôn trọng nỗi buồn có thật sau mất mát nhưng nhắc rằng những điểm tựa quý giá vẫn còn ở phía sau bạn.", rm: "Báo hiệu giai đoạn bắt đầu chấp nhận thực tế, tha thứ cho sai lầm cũ và hướng về phần còn lại." },
    zh: { name: "聖杯五", ez: "水 / 火星在天蠍座", uk: "失落、懊悔、真實悲傷", rk: "接受現實、療癒復原、轉向希望", um: "誠實接納失去的痛感，同時提醒身後仍有完好的資源與支持。別讓遺憾吞沒全部視野。", rm: "代表開始放下執著、逐步原諒自己或他人，並把力量放回仍可把握的事物。" },
  },
  {
    pos: 6, name: "Six of Cups", ez: "Water / Sun in Scorpio",
    uk: "nostalgia, kindness, roots", rk: "clinging backward, maturity, closure",
    um: "Draws warmth from trusted memory, reunion, and uncomplicated kindness offered without calculation.",
    rm: "Warns against idealizing the past to dodge present responsibility. Honor roots while stepping fully into current autonomy.",
    vi: { name: "Sáu Cốc", ez: "Nước / Mặt Trời tại Bọ Cạp", uk: "hoài niệm, tử tế, cội nguồn", rk: "sống trong quá khứ, trưởng thành, khép lại", um: "Gợi lại hơi ấm từ ký ức đẹp, cuộc gặp lại hoặc sự tử tế giản dị không tính toán.", rm: "Cảnh báo việc lý tưởng hóa quá khứ để né tránh trách nhiệm hiện tại. Hãy trân trọng kỷ niệm nhưng sống cho hôm nay." },
    zh: { name: "聖杯六", ez: "水 / 太陽在天蠍座", uk: "懷舊、善意、初心連結", rk: "沉溺過去、走向獨立、告別舊模式", um: "從真誠回憶、重聚或毫無算計的善意中獲得溫暖力量。", rm: "提醒別過度美化過去而逃避當下責任。保留美好印記，但穩健邁向成熟自主。" },
  },
  {
    pos: 7, name: "Seven of Cups", ez: "Water / Venus in Scorpio",
    uk: "imagination, options, illusion risk", rk: "clarity, pruning, commitment",
    um: "Opens vivid possibilities alongside enticing mirages. Test glamorous options against real values, capacity, and concrete facts before deciding.",
    rm: "Cuts through daydreaming into grounded discernment—narrowing scattered fantasies down to one workable choice.",
    vi: { name: "Bảy Cốc", ez: "Nước / Kim Tinh tại Bọ Cạp", uk: "trí tưởng tượng, nhiều lựa chọn, ảo ảnh", rk: "sáng rõ, sàng lọc, chốt quyết định", um: "Mở ra nhiều hướng hấp dẫn nhưng dễ lẫn ảo tưởng. Hãy đối chiếu từng lựa chọn với giá trị thật và nguồn lực hiện có.", rm: "Giúp tỉnh táo thoát khỏi mộng tưởng, thu hẹp các phương án thành một hướng đi khả thi." },
    zh: { name: "聖杯七", ez: "水 / 金星在天蠍座", uk: "想像力、多重選項、幻象風險", rk: "恢復清醒、篩選收斂、落實選擇", um: "充滿誘人想像與多元選擇，但也容易夾雜不切實際的泡影。先以現實條件與核心價值檢驗再決定。", rm: "代表迷霧散去、看清真相，能果斷刪去空想並專注於真正可行的一條路。" },
  },
  {
    pos: 8, name: "Eight of Cups", ez: "Water / Saturn in Pisces",
    uk: "departure, deeper meaning, courage", rk: "avoidance, drifting, premature exit",
    um: "Honors walking away from an outwardly adequate situation that no longer nourishes integrity. Move toward purpose, not merely away from friction.",
    rm: "Flags lingering out of habit or fear, or exiting abruptly without clarifying what you genuinely seek.",
    vi: { name: "Tám Cốc", ez: "Nước / Thổ Tinh tại Song Ngư", uk: "rời đi, tìm ý nghĩa sâu, can đảm", rk: "né tránh, trôi dạt, rời bỏ vội", um: "Ủng hộ quyết định rời khỏi điều không còn nuôi dưỡng tâm hồn dù vẻ ngoài ổn định. Hãy bước về phía điều có ý nghĩa.", rm: "Cho thấy sự do dự vì quen thuộc hoặc rời đi bồng bột khi chưa biết rõ mình tìm kiếm điều gì." },
    zh: { name: "聖杯八", ez: "水 / 土星在雙魚座", uk: "轉身離開、追尋更深意義、勇氣", rk: "逃避現實、漫無目標、倉促退場", um: "有勇氣告別外在看似足夠卻已失去滋養的狀態。記得是朝更真實的方向走，而不只是逃離壓力。", rm: "指出因習慣與恐懼而猶豫不決，或尚未想清楚去向便草率離開。" },
  },
  {
    pos: 9, name: "Nine of Cups", ez: "Water / Jupiter in Pisces",
    uk: "contentment, gratitude, fulfillment", rk: "smugness, excess, hollow win",
    um: "Celebrates earned emotional satisfaction and quiet gratitude. Savor present fulfillment generously without shutting out deeper growth.",
    rm: "Warns that surface comfort or overindulgence cannot fill deeper meaning. Reconnect satisfaction with real relationships and purpose.",
    vi: { name: "Chín Cốc", ez: "Nước / Mộc Tinh tại Song Ngư", uk: "mãn nguyện, biết ơn, đủ đầy", rk: "tự mãn, nuông chiều quá mức, trống rỗng", um: "Khẳng định sự hài lòng cảm xúc xứng đáng và lòng biết ơn với thành quả đạt được. Hãy tận hưởng trọn vẹn và cởi mở.", rm: "Nhắc rằng sự thoải mái bề mặt khó lấp khoảng trống sâu bên trong nếu thiếu kết nối chân thành." },
    zh: { name: "聖杯九", ez: "水 / 木星在雙魚座", uk: "滿足、感恩、心願達成", rk: "自滿、過度放縱、內在空虛", um: "肯定階段性的情感滿足與收穫。好好享受當下成果，並保持開放與感恩。", rm: "提醒表面的舒適或享受未必帶來深層平靜，應重新檢視內在真正渴望的連結與意義。" },
  },
  {
    pos: 10, name: "Ten of Cups", ez: "Water / Mars in Pisces",
    uk: "harmony, belonging, shared peace", rk: "strain, facade, mismatched ideals",
    um: "Reflects durable emotional harmony, chosen family, and everyday peace rooted in mutual care and alignment.",
    rm: "Points to quiet tension behind polished appearances or mismatched expectations. Tend real repair rather than performing harmony.",
    vi: { name: "Mười Cốc", ez: "Nước / Hỏa Tinh tại Song Ngư", uk: "hòa hợp, thuộc về, bình an chung", rk: "căng thẳng ngầm, vỏ bọc đẹp, lệch kỳ vọng", um: "Phản ánh sự gắn kết bền vững, gia đình tinh thần và bình an được xây từ sự quan tâm chân thành mỗi ngày.", rm: "Chỉ ra vết rạn đằng sau vẻ ngoài êm ấm. Hãy đối thoại sửa chữa thật thay vì cố duy trì hình ảnh hoàn hảo." },
    zh: { name: "聖杯十", ez: "水 / 火星在雙魚座", uk: "和諧圓滿、歸屬感、長久安心", rk: "表面和平、期待落差、關係緊繃", um: "象徵建立在日常關懷與價值共識上的情感歸屬與長遠幸福。", rm: "揭露完美表象下的無形壓力或家庭期待衝突，需要真誠修復而非勉強維持形象。" },
  },
  {
    pos: 11, name: "Page of Cups", ez: "Earth of Water",
    uk: "intuitive nudge, tenderness, message", rk: "oversensitivity, escapism, shyness",
    um: "Signals gentle emotional curiosity, creative nudges, or sincere messages of affection or reconciliation. Listen openly without dismissing subtle cues.",
    rm: "Flags escapist daydreaming, mood sensitivity, or holding back honest feelings out of vulnerability fear.",
    vi: { name: "Tiểu Đồng Cốc", ez: "Đất của Nước", uk: "linh cảm dịu dàng, chân thành, tin vui", rk: "nhạy cảm quá mức, mơ mộng trốn tránh, ngại ngùng", um: "Đem tới cảm hứng nghệ thuật nhỏ, lời nhắn ấm áp hoặc trực giác tinh tế. Đừng vội gạt đi tín hiệu cảm xúc chân thật.", rm: "Cho thấy xu hướng trốn vào mơ mộng hoặc dễ tự ái khi phải bày tỏ cảm xúc thật." },
    zh: { name: "聖杯侍者", ez: "水之土", uk: "直覺訊號、溫柔善意、創意訊息", rk: "過度敏感、逃避幻想、害怕表達", um: "帶來細膩的直覺靈感、真誠問候或情感修復的善意訊號，值得溫柔傾聽。", rm: "指出過度沉浸白日夢、情緒敏感易受傷，或不敢坦率表露真實心意。" },
  },
  {
    pos: 12, name: "Knight of Cups", ez: "Fire of Water",
    uk: "idealism, grace, heartfelt pursuit", rk: "inconsistency, charm without substance, fantasy",
    um: "Advances creative or relational devotion with warmth, tact, and sincerity. Anchor idealism with reliable follow-through.",
    rm: "Warns of moody inconsistency, seductive words lacking commitment, or loving an imagined version of someone.",
    vi: { name: "Kỵ Sĩ Cốc", ez: "Lửa của Nước", uk: "lãng mạn, tinh tế, theo đuổi bằng trái tim", rk: "thất thường, lời hứa rỗng, ảo tưởng", um: "Tiến bước trong tình cảm hay nghệ thuật bằng sự chân thành và khéo léo. Hãy đi kèm hành động đáng tin cậy.", rm: "Cảnh báo cảm xúc thất thường, lời lẽ ngọt ngào thiếu cam kết hoặc yêu hình ảnh tự tưởng tượng." },
    zh: { name: "聖杯騎士", ez: "水之火", uk: "浪漫理想、優雅真誠、隨心追尋", rk: "情緒反覆、承諾空泛、陷入幻想", um: "以真誠溫柔的姿態推動感情或創作。若能輔以可靠承諾，美意將更長久。", rm: "警示情緒化不穩定、甜言蜜語缺乏行動支撐，或過度投射理想形象而忽略真實狀況。" },
  },
  {
    pos: 13, name: "Queen of Cups", ez: "Water of Water",
    uk: "empathy, intuition, emotional poise", rk: "codependence, boundary loss, fog",
    um: "Balances deep compassion and intuition with calm internal boundaries. Supportive presence holds space without losing clarity.",
    rm: "Flags absorbing others' moods until depleted, passive withdrawal, or blurred emotional boundaries.",
    vi: { name: "Hoàng Hậu Cốc", ez: "Nước của Nước", uk: "thấu cảm, trực giác, điềm tĩnh cảm xúc", rk: "lệ thuộc cảm xúc, mờ ranh giới, quá tải", um: "Dung hòa lòng trắc ẩn sâu sắc với ranh giới bình an vững vàng. Sự lắng nghe sáng suốt giúp nâng đỡ hiệu quả.", rm: "Cho thấy dễ hút hết cảm xúc tiêu cực của người khác hoặc thu mình thụ động vì cạn kiệt." },
    zh: { name: "聖杯皇后", ez: "水之水", uk: "同理心、直覺、情緒穩定", rk: "界線模糊、情緒耗竭、過度依附", um: "兼具深層共感力與穩定內在邊界。溫柔支持他人的同時，仍能維持清晰自我。", rm: "指出過度吸收他人情緒而掏空自己，或以沉默退縮迴避界線溝通。" },
  },
  {
    pos: 14, name: "King of Cups", ez: "Air of Water",
    uk: "emotional mastery, diplomacy, counsel", rk: "repression, detachment, volatility",
    um: "Navigates turbulent feelings calmly with wise diplomacy and grounded boundaries. Steady composure anchors everyone nearby.",
    rm: "Warns of masking volatility behind cold control, passive manipulation, or burying feelings until they spill sideways.",
    vi: { name: "Quốc Vương Cốc", ez: "Khí của Nước", uk: "làm chủ cảm xúc, ngoại giao, vững vàng", rk: "dồn nén, lạnh nhạt, bất ổn ngầm", um: "Giữ sự bình tĩnh khôn ngoan và bản lĩnh ngoại giao giữa sóng gió cảm xúc. Điềm đạm giúp ổn định cả tập thể.", rm: "Cảnh báo việc dồn nén cảm xúc sau vỏ bọc lạnh lùng hoặc thao túng gián tiếp khi căng thẳng." },
    zh: { name: "聖杯國王", ez: "水之風", uk: "情緒駕馭、圓融溝通、穩定支持", rk: "壓抑冷漠、隱性操控、情緒波動", um: "在風浪中仍能保持清醒同理與穩健分寸，以成熟態度化解衝突並安定局面。", rm: "警示用冷靜外殼壓抑真實感受，或以被動方式左右局面，反而造成信任耗損。" },
  },
];

const SWORDS = [
  {
    pos: 1, name: "Ace of Swords", ez: "Air / Root of Air",
    uk: "clarity, breakthrough, incisive truth", rk: "fog, harsh speech, confusion",
    um: "Slices cleanly through ambiguity with crisp logic and decisive truth. State core facts plainly in one unambiguous sentence.",
    rm: "Flags cloudy judgment, miscommunication, or blunt words cutting deeper than intended. Verify reasoning before speaking.",
    vi: { name: "Át Kiếm", ez: "Khí / Gốc của Khí", uk: "sáng tỏ, đột phá tư duy, sự thật", rk: "mù mờ, lời lẽ gay gắt, hiểu sai", um: "Cắt gọn qua mơ hồ bằng tư duy sắc bén và sự thật rõ ràng. Hãy diễn đạt vấn đề cốt lõi thật minh bạch.", rm: "Cảnh báo suy nghĩ rối rắm, giao tiếp lệch hoặc dùng lời thẳng quá mức gây tổn thương." },
    zh: { name: "寶劍王牌", ez: "風 / 風元素之根", uk: "清明突破、犀利真相、果斷思辨", rk: "思緒混亂、言語傷人、溝通誤解", um: "以俐落邏輯劃開模糊地帶，看見問題核心。用一句清楚不含糊的話講明重點。", rm: "提醒注意判斷失準、資訊誤差，或言辭過於鋒利反而妨礙問題解決。" },
  },
  {
    pos: 2, name: "Two of Swords", ez: "Air / Moon in Libra",
    uk: "stalemate, truce, difficult choice", rk: "deadlock breaks, overload, candor",
    um: "Marks a deliberate pause holding peace while delaying an uncomfortable verdict. Avoiding a decision becomes its own choice.",
    rm: "Indicates hidden facts breaking the stalemate—or overload from too many voices clouding decisive action.",
    vi: { name: "Hai Kiếm", ez: "Khí / Mặt Trăng tại Thiên Bình", uk: "bế tắc, tạm hòa, lựa chọn khó", rk: "phá vỡ thế kẹt, quá tải ý kiến, nhìn thẳng", um: "Giữ thế cân bằng tạm thời bằng cách trì hoãn quyết định khó. Đừng quên sự im lặng cũng là một lựa chọn.", rm: "Báo hiệu thông tin mới phá thế giằng co, hoặc quá tải ý kiến khiến bạn càng khó chốt hướng." },
    zh: { name: "寶劍二", ez: "風 / 月亮在天秤座", uk: "僵局、暫時休戰、兩難抉擇", rk: "打破死結、資訊過載、面對真相", um: "為了維持暫時平靜而迴避艱難決定。請記得拖延本身也是一種選擇，需要補齊關鍵資訊。", rm: "顯示新事實開始打破僵局，或提醒過度聽取外界意見導致思緒癱瘓。" },
  },
  {
    pos: 3, name: "Three of Swords", ez: "Air / Saturn in Libra",
    uk: "heartbreak, blunt truth, grief", rk: "healing, release, processing pain",
    um: "Confronts painful honesty, disappointment, or loss that breaks illusion cleanly. Naming the hurt honestly starts real repair.",
    rm: "Signals gradual emotional recovery, loosening resentment, or avoiding pain behind cold rationalization.",
    vi: { name: "Ba Kiếm", ez: "Khí / Thổ Tinh tại Thiên Bình", uk: "tổn thương, sự thật phũ phàng, đau buồn", rk: "chữa lành, buông bỏ, hồi phục", um: "Đối diện nỗi đau hoặc sự thật thẳng thắn làm tan vỡ kỳ vọng. Gọi tên tổn thương giúp quá trình chữa lành thực sự bắt đầu.", rm: "Đánh dấu bước đầu nguôi ngoai và buông oán giận, dù cần tiếp tục chăm sóc vết thương bên trong." },
    zh: { name: "寶劍三", ez: "風 / 土星在天秤座", uk: "心碎、刺痛真相、失落", rk: "修復療癒、釋放怨氣、逐步走出", um: "直面打破期待的刺耳真相或傷心損失。誠實承認疼痛，才是真正開始修補的起點。", rm: "代表傷口正慢慢癒合、放下執念；同時留意別只用理性壓抑感受。" },
  },
  {
    pos: 4, name: "Four of Swords", ez: "Air / Jupiter in Libra",
    uk: "rest, mental recovery, sanctuary", rk: "restlessness, burnout, re-entry",
    um: "Calls for protected recovery and deliberate silence after strain. Rest here restores strategic sharpness rather than wasting time.",
    rm: "Flags resisting overdue recovery toward burnout, or gradually re-entering active work once recharged.",
    vi: { name: "Bốn Kiếm", ez: "Khí / Mộc Tinh tại Thiên Bình", uk: "nghỉ ngơi, hồi sức tinh thần, tĩnh dưỡng", rk: "bồn chồn, kiệt sức, quay lại guồng", um: "Khuyên bạn tạm rút khỏi áp lực để phục hồi sự minh mẫn. Nghỉ ngơi đúng lúc là bước chuẩn bị chiến lược.", rm: "Cảnh báo cố gồng làm khi đã cạn năng lượng, hoặc dấu hiệu sẵn sàng quay lại sau kỳ nghỉ." },
    zh: { name: "寶劍四", ez: "風 / 木星在天秤座", uk: "休養、思緒沉澱、暫時抽離", rk: "坐立難安、過度耗竭、重新上場", um: "在壓力過後需要刻意安排靜養與抽離。這段休息不是浪費時間，而是恢復清醒判斷力的必要投資。", rm: "提醒忽略休息警訊將走向過勞，或代表休整完成、正準備平穩重返工作。" },
  },
  {
    pos: 5, name: "Five of Swords", ez: "Air / Venus in Aquarius",
    uk: "hollow win, friction, ego clash", rk: "de-escalation, amends, walking away",
    um: "Highlights zero-sum arguments where winning costs trust. Ask whether being right actually advances what matters long term.",
    rm: "Signals stepping down from destructive conflict, seeking repair, or refusing to take manipulative bait.",
    vi: { name: "Năm Kiếm", ez: "Khí / Kim Tinh tại Bảo Bình", uk: "thắng rỗng, xung đột cái tôi, tổn thất", rk: "hạ nhiệt, làm lành, bước ra khỏi tranh chấp", um: "Phơi bày những cuộc tranh luận thắng lời nhưng mất niềm tin. Hãy cân nhắc cái giá dài hạn của việc cố chứng minh mình đúng.", rm: "Báo hiệu mong muốn chấm dứt căng thẳng, nhường cái tôi hoặc dứt khoát rời khỏi cuộc đấu vô ích." },
    zh: { name: "寶劍五", ez: "風 / 金星在水瓶座", uk: "空洞勝利、意氣之爭、信任受損", rk: "降溫止損、修復和解、抽身離開", um: "反映贏了口舌卻輸掉信任的衝突。先問自己：爭贏這場對你真正重要的目標有何幫助？", rm: "表示願意停止消耗戰、放下勝負欲，或不再回應惡意挑釁。" },
  },
  {
    pos: 6, name: "Six of Swords", ez: "Air / Mercury in Aquarius",
    uk: "transition, calmer water, moving on", rk: "stuck baggage, delay, resistance",
    um: "Carries hard-won lessons steadily away from turbulence toward clearer ground. Progress is quiet and real rather than triumphant.",
    rm: "Shows dragging old grievances into a fresh chapter or hesitating at the shore instead of completing the move.",
    vi: { name: "Sáu Kiếm", ez: "Khí / Thủy Tinh tại Bảo Bình", uk: "chuyển tiếp, rời vùng động, tiến bước êm", rk: "mang theo gánh cũ, trì trệ, ngại rời đi", um: "Đưa bạn rời khỏi giai đoạn sóng gió sang vùng bình ổn hơn cùng những bài học quý. Tiến bộ diễn ra lặng lẽ nhưng chắc chắn.", rm: "Cho thấy khó dứt khỏi quá khứ hoặc còn mang nguyên căng thẳng cũ sang môi trường mới." },
    zh: { name: "寶劍六", ez: "風 / 水星在水瓶座", uk: "過渡遷移、駛向平靜、往前走", rk: "拖著舊包袱、停滯卡關、抗拒轉換", um: "帶著經驗平穩離開混亂期，朝向更清朗的新階段。過程或許安靜微緩，但確實正在前進。", rm: "顯示把舊怨氣或慣性壓力一併帶進新環境，或明知該前進卻仍在岸邊徘徊。" },
  },
  {
    pos: 7, name: "Seven of Swords", ez: "Air / Moon in Aquarius",
    uk: "strategy, discretion, stealth", rk: "candor, exposure, rethinking shortcuts",
    um: "Favors discreet strategy and independent thinking—while warning against evasiveness, shortcuts, or hidden motives eroding integrity.",
    rm: "Signals coming clean, exposing flawed shortcuts, or replacing defensive stealth with clear accountability.",
    vi: { name: "Bảy Kiếm", ez: "Khí / Mặt Trăng tại Bảo Bình", uk: "chiến lược, kín đáo, né tránh", rk: "thẳng thắn, phơi bày, bỏ đường tắt", um: "Đòi hỏi cách tiếp cận linh hoạt, kín đáo nhưng cảnh báo sự gian dối hay đường tắt thiếu minh bạch.", rm: "Khuyến khích quay lại sự thẳng thắn, nhận diện sơ hở trong kế hoạch cũ và giải quyết minh bạch." },
    zh: { name: "寶劍七", ez: "風 / 月亮在水瓶座", uk: "策略、低調謹慎、捷徑風險", rk: "坦承面對、秘密揭露、修正做法", um: "適合運用靈活策略與審慎保留，同時警示逃避溝通、走捷徑或隱瞞動機帶來的反噬。", rm: "指向選擇說出實話、看清投機做法的漏洞，以坦誠負責取代過度防備。" },
  },
  {
    pos: 8, name: "Eight of Swords", ez: "Air / Jupiter in Gemini",
    uk: "mental trap, fear, perceived bind", rk: "release, agency, seeing exits",
    um: "Exposes self-reinforcing thoughts exaggerating helplessness. Test perceived limits objectively; practical exits remain closer than worry claims.",
    rm: "Marks breaking out of limiting narratives, lowering fear, and acting on newly visible options.",
    vi: { name: "Tám Kiếm", ez: "Khí / Mộc Tinh tại Song Tử", uk: "bẫy suy nghĩ, lo sợ, cảm giác bó buộc", rk: "thoát khỏi nỗi sợ, tự chủ, thấy lối ra", um: "Phơi bày những giới hạn do tâm trí tự phóng đại. Hãy tách biệt rào cản thật với nỗi lo tưởng tượng.", rm: "Đánh dấu bước thoát khỏi niềm tin kìm hãm, nhìn thấy lối đi thực tế vốn vẫn ở ngay cạnh." },
    zh: { name: "寶劍八", ez: "風 / 木星在雙子座", uk: "思維困局、自我設限、無力感", rk: "解開束縛、找回主動權、看見出口", um: "揭露恐懼與慣性念頭如何放大受困感。客觀區分現實限制與自我猜測，你會發現仍有機動空間。", rm: "代表開始跳脫限制性信念，不再被焦慮蒙蔽，能逐步採取實際行動。" },
  },
  {
    pos: 9, name: "Nine of Swords", ez: "Air / Mars in Gemini",
    uk: "anxiety, rumination, sleepless worry", rk: "relief, support, naming fears",
    um: "Magnifies worst-case stories far beyond daylight scale. Avoid major verdicts while exhausted and verify fears against concrete facts.",
    rm: "Signals waking from mental spirals, sharing worries aloud with trusted allies, and shrinking dread into manageable steps.",
    vi: { name: "Chín Kiếm", ez: "Khí / Hỏa Tinh tại Song Tử", uk: "lo âu, nghĩ quá mức, mất ngủ", rk: "dịu lại, chia sẻ, đối chiếu thực tế", um: "Cho thấy tâm trí đang thổi phồng rủi ro quá mức khi mệt mỏi. Đừng chốt quyết định lớn lúc căng thẳng nhất.", rm: "Báo hiệu bạn bắt đầu thoát khỏi vòng xoáy lo âu, biết tìm sự chia sẻ và thu nhỏ vấn đề về đúng kích cỡ." },
    zh: { name: "寶劍九", ez: "風 / 火星在雙子座", uk: "焦慮反芻、失眠、過度擔憂", rk: "緩解恐懼、尋求支援、理性拆解", um: "顯示疲憊與深夜情緒正把問題放大到超出實情。別在高壓時刻下重大定論，先用白天的事實核對。", rm: "象徵逐漸走出惡性胡思亂想，願意說出口尋求協助，把恐懼縮回可處理的範圍。" },
  },
  {
    pos: 10, name: "Ten of Swords", ez: "Air / Sun in Gemini",
    uk: "final closure, exhaustion, bottom", rk: "recovery, resilience, letting go",
    um: "Closes an exhausting cycle decisively—painful finality paired with unmistakable dawn ahead. Stop reviving what has already ended.",
    rm: "Points to slow, real recovery after collapse and resisting lingering attachment to past injury.",
    vi: { name: "Mười Kiếm", ez: "Khí / Mặt Trời tại Song Tử", uk: "chấm dứt hoàn toàn, chạm đáy, bình minh mới", rk: "phục hồi, kiên cường, buông quá khứ", um: "Khép lại dứt điểm một chu kỳ kiệt sức. Đừng cố níu kéo điều đã kết thúc; ánh sáng mới chỉ mở khi bạn quay về phía trước.", rm: "Báo hiệu tiến trình hồi phục chậm mà chắc sau cú sốc, khuyến khích buông nỗi đau cũ." },
    zh: { name: "寶劍十", ez: "風 / 太陽在雙子座", uk: "徹底結束、耗盡觸底、黎明將至", rk: "逐步康復、韌性回升、放下傷痛", um: "宣告令人筋疲力盡的階段已確實落幕。停止試圖挽救早已結束的事物，轉身迎接下一道晨光。", rm: "代表最糟的時刻已過、正緩慢重建復原；同時提醒別反覆重溫舊傷口。" },
  },
  {
    pos: 11, name: "Page of Swords", ez: "Earth of Air",
    uk: "inquiry, sharp curiosity, facts", rk: "gossip, bluntness, scattered talk",
    um: "Brings alert questioning, rapid research, and candid fact-finding. Pair sharp curiosity with tactful delivery.",
    rm: "Warns of unverified rumors, defensive nitpicking, or speaking sharply before finishing basic homework.",
    vi: { name: "Tiểu Đồng Kiếm", ez: "Đất của Khí", uk: "tìm hiểu, nhạy bén, kiểm chứng", rk: "đồn đoán, soi mói, vội lời", um: "Đề cao tinh thần ham học hỏi, đặt câu hỏi sắc sảo và kiểm chứng thông tin kỹ trước khi kết luận.", rm: "Cảnh báo tin đồn chưa kiểm chứng, bắt lỗi vụn vặt hoặc nói năng thiếu tinh tế." },
    zh: { name: "寶劍侍者", ez: "風之土", uk: "求證探索、敏銳好奇、蒐集資訊", rk: "八卦猜測、苛刻挑剔、言詞急躁", um: "帶來警覺的觀察力與坦率提問。把鋒利的好奇心搭配基本禮貌與查證功夫。", rm: "提醒防範未經證實的消息、防衛性挑毛病，或還沒看清全貌就急著下判斷。" },
  },
  {
    pos: 12, name: "Knight of Swords", ez: "Fire of Air",
    uk: "decisive speed, focus, directness", rk: "tunnel vision, blunt haste, conflict",
    um: "Charges straight toward truth or targets with rapid wit and zero hesitation. Check one key blind spot before accelerating.",
    rm: "Flags aggressive bluntness, jumping to conclusions, or steamrolling nuance in frantic urgency.",
    vi: { name: "Kỵ Sĩ Kiếm", ez: "Lửa của Khí", uk: "tốc độ quyết đoán, thẳng thắn, sắc bén", rk: "vội vã, cứng nhắc, va chạm lời nói", um: "Lao thẳng tới mục tiêu bằng sự sắc sảo và tốc độ. Dành một nhịp kiểm tra điểm mù trước khi bứt tốc.", rm: "Cảnh báo sự nóng nảy hấp tấp, kết luận vội hoặc quá thẳng thừng bỏ qua sắc thái xung quanh." },
    zh: { name: "寶劍騎士", ez: "風之火", uk: "果斷加速、直接銳利、全力聚焦", rk: "視野狹隘、急躁失禮、言語衝撞", um: "以迅雷速度與清晰思辨直取目標。出發前多停一拍確認盲點，效果會更穩。", rm: "警示急功近利、武斷下結論，或過度強勢忽略他人感受與脈絡細節。" },
  },
  {
    pos: 13, name: "Queen of Swords", ez: "Water of Air",
    uk: "discernment, candor, boundaries", rk: "coldness, cynicism, guardedness",
    um: "Applies crisp fairness, lived wisdom, and clean boundaries without pretense. Honest precision works best paired with steady warmth.",
    rm: "Warns of bitter detachment, sharp sarcasm, or letting past hurt harden fair judgment.",
    vi: { name: "Hoàng Hậu Kiếm", ez: "Nước của Khí", uk: "sáng suốt, thẳng thắn, ranh giới rõ", rk: "lạnh lùng, mỉa mai, khép mình", um: "Sử dụng sự tỉnh táo công tâm và ranh giới rành mạch đúc kết từ trải nghiệm. Sự rõ ràng không cần đi kèm cay nghiệt.", rm: "Cảnh báo thái độ lạnh nhạt, lời châm chọc hoặc để tổn thương cũ làm cứng nhắc phán đoán." },
    zh: { name: "寶劍皇后", ez: "風之水", uk: "明辨是非、坦誠、界線分明", rk: "冷峻疏離、尖銳挖苦、過度防備", um: "以歷練淬鍊出的清醒與公平劃出清楚界線。做到坦率精準，同時保留基本溫度。", rm: "提醒防範因過往受傷而變得過度冷酷、語帶諷刺或拒絕信任。" },
  },
  {
    pos: 14, name: "King of Swords", ez: "Air of Air",
    uk: "logic, integrity, principled rule", rk: "dogma, weaponized logic, coldness",
    um: "Governs complex decisions through impartial evidence, clear ethics, and disciplined communication.",
    rm: "Flags rigid dogma, using logic strictly to win, or detaching completely from human impact.",
    vi: { name: "Quốc Vương Kiếm", ez: "Khí của Khí", uk: "lý trí, nguyên tắc, phán đoán công tâm", rk: "giáo điều, áp đặt lý lẽ, vô cảm", um: "Đưa ra quyết định phức tạp dựa trên bằng chứng khách quan, đạo đức rõ ràng và lập luận chặt chẽ.", rm: "Cảnh báo sự cứng nhắc máy móc, dùng lý lẽ để áp chế hoặc bỏ qua yếu tố con người." },
    zh: { name: "寶劍國王", ez: "風之風", uk: "理性邏輯、原則正義、專業裁斷", rk: "僵化教條、濫用邏輯、缺乏溫度", um: "以客觀證據、公正倫理與清晰表達駕馭複雜決策。", rm: "警示固執己見、把邏輯當作打壓工具，或冷漠到忽略人的實際處境。" },
  },
];

const PENTACLES = [
  {
    pos: 1, name: "Ace of Pentacles", ez: "Earth / Root of Earth",
    uk: "practical seed, stability, offer", rk: "missed chance, poor budget, rushed start",
    um: "Plants a tangible opening in work, finances, or health. Consistent grounded care turns a modest seed into lasting stability.",
    rm: "Points to overlooked practical options, weak budgeting, or chasing quick wins instead of sturdy groundwork.",
    vi: { name: "Át Tiền", ez: "Đất / Gốc của Đất", uk: "cơ hội thực tế, ổn định, khởi đầu tài chính", rk: "bỏ lỡ, quản lý lỏng, vội vàng", um: "Gieo một hạt mầm thực tiễn trong công việc, tài chính hoặc sức khỏe. Chăm sóc đều đặn sẽ tạo thành quả bền lâu.", rm: "Cảnh báo bỏ sót cơ hội thiết thực, kế hoạch chi tiêu lỏng lẻo hoặc nóng vội tìm lợi nhanh." },
    zh: { name: "錢幣王牌", ez: "土 / 土元素之根", uk: "務實機會、穩定開端、資源種子", rk: "錯失良機、預算鬆散、急功近利", um: "在工作、財務或健康上迎來具體可落地的起點。穩定投入日常照護，便能累積長久成果。", rm: "指出忽略眼前務實選項、規劃不夠周延，或只想走捷徑而跳過打底。" },
  },
  {
    pos: 2, name: "Two of Pentacles", ez: "Earth / Jupiter in Capricorn",
    uk: "balance, adaptability, pacing", rk: "overload, dropped balls, disorganization",
    um: "Manages shifting schedules, budgets, and priorities through agile pacing. Track real capacity instead of improvising endlessly.",
    rm: "Flags overstretched commitments, financial disorganization, or pretending balance holds while running on fumes.",
    vi: { name: "Hai Tiền", ez: "Đất / Mộc Tinh tại Ma Kết", uk: "cân bằng, linh hoạt, xoay xở", rk: "quá tải, rối lịch trình, thiếu tổ chức", um: "Điều phối linh hoạt nhiều ưu tiên, lịch trình và tài chính. Hãy theo dõi sức chứa thật thay vì xoay xở theo cảm tính.", rm: "Báo hiệu ôm đồm quá mức, lộn xộn tài chính hoặc cố giữ vẻ ổn định khi đã thấm mệt." },
    zh: { name: "錢幣二", ez: "土 / 木星在摩羯座", uk: "平衡調度、靈活應變、時間管理", rk: "超負荷、顧此失彼、缺乏條理", um: "在變動中靈活調配時間、預算與多項任務。清楚掌握真實餘裕，勝過盲目臨場硬撐。", rm: "提醒同時扛下過多事務導致漏拍、帳目混亂，或強裝從容其實早已吃力。" },
  },
  {
    pos: 3, name: "Three of Pentacles", ez: "Earth / Mars in Capricorn",
    uk: "collaboration, craft, feedback", rk: "silos, friction, uneven quality",
    um: "Builds enduring work through skilled teamwork, clear roles, and constructive critique. Shared craftsmanship outperforms lone heroism.",
    rm: "Points to misaligned collaboration, working in silos, or skipping peer review at the cost of quality.",
    vi: { name: "Ba Tiền", ez: "Đất / Hỏa Tinh tại Ma Kết", uk: "hợp tác, tay nghề, phản hồi xây dựng", rk: "làm việc rời rạc, lệch vai trò, chất lượng kém", um: "Xây dựng thành quả bền vững nhờ phối hợp chuyên môn, phân vai rõ và tiếp thu góp ý nghiêm túc.", rm: "Chỉ ra thiếu đồng bộ đội nhóm, ngại trao đổi hoặc bỏ qua khâu rà soát chất lượng." },
    zh: { name: "錢幣三", ez: "土 / 火星在摩羯座", uk: "專業協作、工藝品質、回饋精進", rk: "各行其是、合作不順、品質失準", um: "透過清楚分工、專業配合與開放回饋打造耐用成果。團隊協作遠勝單打獨鬥。", rm: "顯示溝通斷裂、固守個人做法或跳過檢核流程而拉低整體品質。" },
  },
  {
    pos: 4, name: "Four of Pentacles", ez: "Earth / Sun in Capricorn",
    uk: "conservation, security, control", rk: "scarcity fear, release, overspending",
    um: "Protects hard-won stability through prudent boundaries—while checking whether tight grip is freezing healthy growth or generosity.",
    rm: "Shows releasing rigid scarcity fear and circulating resources freely, or swinging toward impulsive overspending.",
    vi: { name: "Bốn Tiền", ez: "Đất / Mặt Trời tại Ma Kết", uk: "bảo toàn, an toàn tài chính, kiểm soát", rk: "sợ thiếu thốn, buông lỏng, tiêu quá tay", um: "Bảo vệ sự ổn định nhờ quản lý thận trọng, nhưng cần phân biệt giữ gìn khôn ngoan với ôm chặt vì lo sợ.", rm: "Đánh dấu lúc nới lỏng nỗi lo thiếu thốn, hoặc cảnh báo xu hướng chi tiêu thiếu kiểm soát." },
    zh: { name: "錢幣四", ez: "土 / 太陽在摩羯座", uk: "穩健保存、安全感、掌控邊界", rk: "鬆開匱乏感、適度流動、衝動消費", um: "藉由謹慎理財守住既有基礎；同時檢視自己是否因為不安而抓太緊，阻斷成長機會。", rm: "代表開始放下過度控制與匱乏恐懼，或提醒避免另一端的無節制開銷。" },
  },
  {
    pos: 5, name: "Five of Pentacles", ez: "Earth / Mercury in Taurus",
    uk: "strain, scarcity, isolation", rk: "recovery, support, turning corner",
    um: "Acknowledges tangible shortfall, fatigue, or isolation while highlighting real help closer than pride admits. Reach out practically.",
    rm: "Signals gradual recovery from hardship, accepting community aid, and rebuilding steady financial or physical footing.",
    vi: { name: "Năm Tiền", ez: "Đất / Thủy Tinh tại Kim Ngưu", uk: "khó khăn, thiếu hụt, cô độc", rk: "hồi phục, đón nhận giúp đỡ, vượt qua", um: "Ghi nhận áp lực vật chất hoặc mệt mỏi hiện tại nhưng nhắc rằng sự hỗ trợ thực tế vẫn ở rất gần. Hãy chủ động mở lời.", rm: "Báo hiệu cơn khó khăn dần lùi lại khi bạn biết đón nhận trợ giúp và từng bước ổn định lại." },
    zh: { name: "錢幣五", ez: "土 / 水星在金牛座", uk: "資源吃緊、疲憊、孤立感", rk: "逐步復甦、接納支援、渡過低谷", um: "承認現實中的短缺或壓力，同時提醒實際支援比面子想像的更近，適時開口求助。", rm: "顯示最艱難的處境正在好轉，透過尋求協助與務實調整重建安全根基。" },
  },
  {
    pos: 6, name: "Six of Pentacles", ez: "Earth / Moon in Taurus",
    uk: "reciprocity, generosity, fair trade", rk: "imbalance, strings attached, debt",
    um: "Maintains dignified flow of resources, mentorship, and mutual support where terms stay fair and transparent.",
    rm: "Warns of unequal exchange, strings-attached help, or undervaluing skilled labor until resentment builds.",
    vi: { name: "Sáu Tiền", ez: "Đất / Mặt Trăng tại Kim Ngưu", uk: "trao đổi công bằng, hào phóng, nâng đỡ", rk: "lệch thế, điều kiện ngầm, mắc nợ", um: "Duy trì dòng chảy công bằng giữa cho và nhận trong tài chính lẫn cố vấn, giữ sự minh bạch và tôn trọng.", rm: "Cảnh báo trao đổi thiếu cân bằng, giúp đỡ có điều kiện ngầm hoặc tự định giá thấp công sức." },
    zh: { name: "錢幣六", ez: "土 / 月亮在金牛座", uk: "公平互惠、慷慨支持、資源流動", rk: "條件不對等、暗藏牽絆、付出失衡", um: "強調有尊嚴且透明的資源交換與互助，讓施與受都能維持長久平衡。", rm: "警示不對等的關係、附加條件的幫忙，或長期低估自身勞務價值而累積不滿。" },
  },
  {
    pos: 7, name: "Seven of Pentacles", ez: "Earth / Saturn in Taurus",
    uk: "audit, patience, long yield", rk: "impatience, sunk cost, quitting",
    um: "Invites a calm mid-season review of long-range investments. Prune wasted effort while giving healthy roots realistic time.",
    rm: "Flags pulling up roots prematurely out of frustration, or pouring energy into barren routines without reassessment.",
    vi: { name: "Bảy Tiền", ez: "Đất / Thổ Tinh tại Kim Ngưu", uk: "đánh giá lại, kiên nhẫn, tầm nhìn dài", rk: "nóng vội, cố đấm ăn xôi, bỏ sớm", um: "Mời bạn dừng lại kiểm tra hiệu quả đầu tư công sức. Cắt tỉa phần kém sinh lời và cho nền tảng tốt thêm thời gian.", rm: "Cảnh báo nản lòng rút lui quá sớm hoặc tiếp tục đổ sức vào hướng đi không còn triển vọng." },
    zh: { name: "錢幣七", ez: "土 / 土星在金牛座", uk: "階段盤點、耐心等待、長期回報", rk: "急躁放棄、沉沒成本、方向停滯", um: "停下腳步理性評估長期投入的實際效益。修剪低報酬項目，給健康根基足夠時間成長。", rm: "提醒別因短暫緩慢而過早放棄，也別盲目把精力耗在毫無產出的舊模式。" },
  },
  {
    pos: 8, name: "Eight of Pentacles", ez: "Earth / Sun in Virgo",
    uk: "craft, repetition, mastery", rk: "perfectionism, tedium, shortcuts",
    um: "Rewards deliberate daily practice, quality attention, and patient apprenticeship. Focused consistency builds durable authority.",
    rm: "Points to burnout from repetitive detail, perfectionist stalling, or working hard on misaligned priorities.",
    vi: { name: "Tám Tiền", ez: "Đất / Mặt Trời tại Xử Nữ", uk: "rèn nghề, kiên trì, tinh thông", rk: "cầu toàn quá mức, nhàm chán, làm qua loa", um: "Đề cao sự rèn luyện tập trung mỗi ngày và chăm chút chất lượng. Sự bền bỉ âm thầm tạo nên năng lực vững chắc.", rm: "Cảnh báo mệt mỏi vì lặp lại, cầu toàn gây chậm trễ hoặc dồn sức vào việc không đúng trọng tâm." },
    zh: { name: "錢幣八", ez: "土 / 太陽在處女座", uk: "匠心精進、持續練習、專業累積", rk: "完美主義卡關、倦怠枯燥、敷衍了事", um: "肯定專注踏實的日常打磨。不求一步登天，穩定累積細節實力自然建立權威。", rm: "指出過度鑽牛角尖拖慢進度、對重複感到疲倦，或投入精力卻偏離核心目標。" },
  },
  {
    pos: 9, name: "Nine of Pentacles", ez: "Earth / Venus in Virgo",
    uk: "independence, poise, earned fruit", rk: "status chasing, isolation, overwork",
    um: "Honors earned self-sufficiency, calm dignity, and enjoying disciplined labor without apologizing for healthy boundaries.",
    rm: "Flags hustling for surface prestige, struggling to rest after winning, or guarding independence into isolation.",
    vi: { name: "Chín Tiền", ez: "Đất / Kim Tinh tại Xử Nữ", uk: "độc lập, tự chủ, thành quả xứng đáng", rk: "chạy theo hào nhoáng, làm quá sức, khép kín", um: "Tôn vinh sự tự lập tài chính và cuộc sống tinh tế xây nên từ kỷ luật. Hãy trân trọng thành quả bạn tự tay tạo ra.", rm: "Cảnh báo mải chạy theo vẻ ngoài, không biết tận hưởng khi đã đạt mục tiêu hoặc tự cô lập bản thân." },
    zh: { name: "錢幣九", ez: "土 / 金星在處女座", uk: "獨立自主、從容質感、豐收果實", rk: "追逐表面排場、過勞難歇、自我封閉", um: "肯定憑藉自律換來的穩定富足與優雅界線。安心品味自己建立的成果。", rm: "提醒別過度追求外在光環、習慣緊繃而忘了休息，或因過度防備而拒絕健康的互賴。" },
  },
  {
    pos: 10, name: "Ten of Pentacles", ez: "Earth / Mercury in Virgo",
    uk: "legacy, enduring security, roots", rk: "short-termism, disputes, instability",
    um: "Builds durable systems, long-term wealth, and shared stability structured to outlast any single season.",
    rm: "Highlights family or financial disputes over resources, or short-term choices quietly undermining long-range security.",
    vi: { name: "Mười Tiền", ez: "Đất / Thủy Tinh tại Xử Nữ", uk: "di sản, vững bền dài hạn, nền tảng gia đình", rk: "tư duy ngắn hạn, tranh chấp tài sản, bất ổn", um: "Hướng tới xây dựng tài sản, hệ thống và sự an toàn lâu dài đủ vững qua nhiều giai đoạn.", rm: "Cảnh báo mâu thuẫn tiền bạc trong gia đình hoặc quyết định ngắn hạn làm suy yếu nền tảng bền vững." },
    zh: { name: "錢幣十", ez: "土 / 水星在處女座", uk: "長久傳承、穩固根基、系統安全", rk: "短視決策、資源爭執、根基動搖", um: "著眼於能長期運作的資產、家庭保障與制度基礎，做出讓未來站得更穩的選擇。", rm: "指出家庭或合作中因金錢引發的摩擦，或提醒修正損及長遠穩定的短線做法。" },
  },
  {
    pos: 11, name: "Page of Pentacles", ez: "Earth of Earth",
    uk: "grounded study, plan, modest start", rk: "procrastination, drift, impatience",
    um: "Approaches learning, budgets, or new career tracks with sincere curiosity and disciplined follow-through.",
    rm: "Points to procrastination, dreaming without drafting concrete steps, or expecting mastery before practicing basics.",
    vi: { name: "Tiểu Đồng Tiền", ez: "Đất của Đất", uk: "học hỏi thực tế, kế hoạch rõ, khởi đầu chắc", rk: "trì hoãn, mơ hồ, nóng vội", um: "Tiếp cận cơ hội học tập hay sự nghiệp bằng sự chăm chỉ và kế hoạch nhỏ dễ làm ngay.", rm: "Cho thấy sự trì hoãn, nói nhiều làm ít hoặc mong thành thạo nhanh khi chưa nắm nền tảng." },
    zh: { name: "錢幣侍者", ez: "土之土", uk: "踏實學習、務實計畫、穩健起步", rk: "拖延、缺少執行、好高騖遠", um: "以真誠好奇與踏實態度投入新技能、進修或職涯起點，重視可執行的基礎步驟。", rm: "反映紙上談兵、遲遲不動手，或跳過基本功卻期待快速熟練。" },
  },
  {
    pos: 12, name: "Knight of Pentacles", ez: "Fire of Earth",
    uk: "reliability, method, patience", rk: "rut, stagnation, corner-cutting",
    um: "Wins through unglamorous consistency, thorough checklists, and dependable execution across the long haul.",
    rm: "Warns of stubborn routine hardening into a rut, perfectionist drag, or losing patience halfway through.",
    vi: { name: "Kỵ Sĩ Tiền", ez: "Lửa của Đất", uk: "đáng tin cậy, bài bản, kiên nhẫn", rk: "lối mòn, trì trệ, làm tắt", um: "Gặt hái thành công bằng sự kỷ luật, đều đặn và hoàn thành trọn vẹn từng chi tiết dù không hào nhoáng.", rm: "Cảnh báo bám cứng lối mòn bảo thủ, quá chậm vì cầu toàn hoặc chán nản bỏ ngang." },
    zh: { name: "錢幣騎士", ez: "土之火", uk: "可靠執行、按部就班、耐久力", rk: "陷入僵化、停滯無趣、半途敷衍", um: "靠著誠懇穩定、細心核對與不間斷執行贏得長期信任與成果。", rm: "指出過度墨守成規變成死胡同、完美主義拖慢進度，或因厭倦而在收尾階段草率。" },
  },
  {
    pos: 13, name: "Queen of Pentacles", ez: "Water of Earth",
    uk: "stewardship, warmth, resourcefulness", rk: "overwork, clutter, neglect of self",
    um: "Pairs warm hospitality with grounded financial competence, keeping home, body, and daily operations calm and resilient.",
    rm: "Flags caring for everyone else while draining personal health, or worrying over finances without organizing clearly.",
    vi: { name: "Hoàng Hậu Tiền", ez: "Nước của Đất", uk: "chăm lo khéo léo, ấm áp, vững tài chính", rk: "ôm đồm, lộn xộn, quên chăm bản thân", um: "Kết hợp sự quan tâm ấm áp với năng lực quản lý thực tế, giữ nhịp sống và công việc ngăn nắp, an ổn.", rm: "Cảnh báo dồn hết sức chăm sóc người khác mà bỏ bê sức khỏe mình hoặc lo âu tài chính nhưng thiếu sắp xếp." },
    zh: { name: "錢幣皇后", ez: "土之水", uk: "務實照顧、溫暖理財、秩序感", rk: "過度操勞、忽略自我、財務焦慮", um: "兼具溫暖關懷與穩健管理力，讓生活空間、身體與工作維持踏實安穩。", rm: "提醒別只顧照顧所有人卻耗損自己，或光擔心預算卻未整理實際收支。" },
  },
  {
    pos: 14, name: "King of Pentacles", ez: "Air of Earth",
    uk: "mastery, stewardship, enterprise", rk: "materialism, rigidity, risk-aversion",
    um: "Turns vision into reliable, trustworthy enterprise through seasoned resource stewardship and disciplined generosity.",
    rm: "Warns of defining worth solely by status, resisting necessary adaptation, or swinging between hoarding and carelessness.",
    vi: { name: "Quốc Vương Tiền", ez: "Khí của Đất", uk: "vững vàng vật chất, quản trị, hào phóng", rk: "thực dụng cứng nhắc, bảo thủ, ngại đổi mới", um: "Biến tầm nhìn thành nền tảng bền vững đáng tin nhờ quản lý tài nguyên khôn ngoan và sự điềm tĩnh.", rm: "Cảnh báo đo giá trị chỉ bằng địa vị, ngại đổi mới cần thiết hoặc mất cân bằng trong quản lý tiền bạc." },
    zh: { name: "錢幣國王", ez: "土之風", uk: "資產駕馭、穩健經營、值得信賴", rk: "拜金僵化、抗拒變革、過度保守", um: "以成熟經驗與紀律把願景落實為長期穩定的事業與生活保障。", rm: "警示過度用金錢衡量價值、拒絕必要的調整創新，或在守財與冒險間失衡。" },
  },
];

const ALL_CARDS = [
  ...MAJOR_ARCANA,
  ...WANDS.map((c) => ({ suit: "Wand", ...c })),
  ...CUPS.map((c) => ({ suit: "Cup", ...c })),
  ...SWORDS.map((c) => ({ suit: "Sword", ...c })),
  ...PENTACLES.map((c) => ({ suit: "Pentacle", ...c })),
];

if (ALL_CARDS.length !== 78) {
  throw new Error(`Expected 78 cards, got ${ALL_CARDS.length}`);
}

const esc = (str) => String(str).replace(/'/g, "''");

function buildCardUpdateSql(card) {
  const metadata = {
    element_zodiac: card.ez,
    upright_keywords: card.uk,
    reversed_keywords: card.rk,
    upright_meaning: card.um,
    reversed_meaning: card.rm,
    i18n: {
      vi: {
        card_name: card.vi.name,
        element_zodiac: card.vi.ez,
        upright_keywords: card.vi.uk,
        reversed_keywords: card.vi.rk,
        upright_meaning: card.vi.um,
        reversed_meaning: card.vi.rm,
      },
      "zh-TW": {
        card_name: card.zh.name,
        element_zodiac: card.zh.ez,
        upright_keywords: card.zh.uk,
        reversed_keywords: card.zh.rk,
        upright_meaning: card.zh.um,
        reversed_meaning: card.zh.rm,
      },
    },
  };

  const json = esc(JSON.stringify(metadata));
  return `UPDATE public.cards SET card_name = '${esc(card.name)}', card_metadata = '${json}'::jsonb WHERE card_suit = '${esc(card.suit)}' AND card_position = ${card.pos} AND COALESCE(is_deleted, false) = false;`;
}

const header = `-- Torooto 78-Card RWS Correspondence Fix, Concise English Synthesis & Trilingual i18n (en / vi / zh-TW)
-- Generated by generate_78_cards_migration.mjs
-- Preserves card_id, deck_id, card_suit, card_position, and image_url.

CREATE EXTENSION IF NOT EXISTS unaccent;

`;

const outPath = path.join(__dirname, "004_multilingual_rag_and_cards.sql");
fs.writeFileSync(
  outPath,
  header + ALL_CARDS.map(buildCardUpdateSql).join("\n") + "\n",
  "utf8",
);

const bySuit = {};
for (const c of ALL_CARDS) {
  (bySuit[c.suit] ||= []).push(buildCardUpdateSql(c));
}
for (const [suit, stmts] of Object.entries(bySuit)) {
  const safe = suit.toLowerCase().replace(/\s+/g, "_");
  const scratchDir = path.join(
    "C:\\Users\\PC\\.gemini\\antigravity\\brain\\e0560351-3cf9-4dca-ad2f-d70aa582f8f6\\scratch\\cards_sql",
  );
  fs.mkdirSync(scratchDir, { recursive: true });
  fs.writeFileSync(path.join(scratchDir, `${safe}.sql`), stmts.join("\n"), "utf8");
}

console.log(`Generated ${ALL_CARDS.length} card updates -> ${outPath}`);
