/**
 * Built-in questions for Hỏi nhau. Content lives only in code: ids are stable forever so that stored answers keep
 * pointing at the same question. Never reorder, rename or remove an entry; new entries are only appended. Everything is frozen.
 * Themes repeat in this order: kỷ niệm của hai đứa, hiểu nhau hơn, ước mơ và tương lai, vui vẻ linh tinh.
 */
(function (root) {
  "use strict";

  function freezeAll(list) {
    list.forEach((item) => Object.freeze(item));
    return Object.freeze(list);
  }

  const DAILY_TEXTS = [
    "Khoảnh khắc nào gần đây khiến bạn thấy thương người kia nhất?",
    "Một thói quen nhỏ của người kia mà bạn thầm thích là gì?",
    "Nếu được đi đâu cùng nhau ngay ngày mai, bạn chọn nơi nào?",
    "Điều gì làm bạn bật cười hôm nay?",
    "Buổi hẹn nào của hai đứa bạn nhớ nhất, và vì sao?",
    "Điều gì ở người kia mà bạn nghĩ ít ai biết?",
    "Mười năm nữa, bạn muốn hai đứa đang làm gì vào một buổi sáng cuối tuần?",
    "Nếu hai đứa có một ngày không phải làm gì, bạn muốn bắt đầu từ đâu?",
    "Món ăn nào hai đứa từng ăn cùng nhau khiến bạn nhớ mãi?",
    "Lúc nào bạn thấy được người kia hiểu mình nhất?",
    "Bạn muốn cùng người kia học thử một điều gì mới?",
    "Nếu có một siêu năng lực nhỏ xíu, bạn chọn gì?",
    "Lần đầu hai đứa nói chuyện lâu với nhau, bạn nhớ điều gì?",
    "Điều gì giúp bạn bình tĩnh lại sau một ngày dài?",
    "Căn nhà mơ ước của hai đứa sẽ có góc nào đặc biệt nhất?",
    "Nếu hôm nay là một bài hát, bạn chọn bài nào?",
    "Bạn còn nhớ bộ phim đầu tiên hai đứa cùng xem không?",
    "Điều gì bạn hay quên nói với người kia nhưng muốn nói?",
    "Chuyến đi nào bạn mong hai đứa cùng thực hiện trong năm nay?",
    "Nếu được đổi tên cho ngày hôm nay, bạn đặt tên là gì?",
    "Bức ảnh nào của hai đứa khiến bạn mỉm cười mỗi lần xem lại?",
    "Khi buồn, bạn muốn người kia làm gì cho bạn nhất?",
    "Một mục tiêu nhỏ bạn muốn làm xong trước cuối năm là gì?",
    "Nếu được nuôi một con vật cùng nhau, bạn chọn con gì?",
    "Điều gì ở lần hẹn đầu khiến bạn hồi hộp nhất?",
    "Một điều người kia dạy bạn mà bạn thấy biết ơn là gì?",
    "Bạn muốn hai đứa có thêm truyền thống nhỏ nào mỗi tuần?",
    "Nếu hai đứa mở một quán nhỏ, quán sẽ bán gì?",
    "Nơi nào trong thành phố gợi cho bạn nhiều kỷ niệm của hai đứa nhất?",
    "Điều gì khiến bạn thấy an toàn khi ở cạnh người kia?",
    "Bạn mơ về một ngày kỷ niệm của hai đứa trông như thế nào?",
    "Nếu được ngủ nướng cả ngày, bạn sẽ mơ thấy điều gì?",
    "Câu chuyện nào về hai đứa bạn muốn kể mãi cho người khác nghe?",
    "Bạn thấy mình thay đổi thế nào từ khi ở bên người kia?",
    "Bạn muốn học nấu món gì để làm cho người kia ăn?",
    "Nếu được chọn một biệt danh mới cho người kia, bạn gọi là gì?",
    "Ngày bình thường nào của hai đứa bạn muốn giữ lại mãi?",
    "Điều nhỏ nào người kia làm khiến bạn vui cả ngày?",
    "Hai đứa nên cùng nhau bỏ thói quen xấu nào trong năm tới?",
    "Nếu hôm nay trời mưa cả ngày, bạn muốn làm gì cùng nhau?",
    "Một lần hai đứa lạc đường hay gặp sự cố vui, bạn còn nhớ không?",
    "Bạn thấy người kia giỏi nhất ở điều gì?",
    "Bạn mong hai đứa sẽ cùng trồng hay nuôi điều gì đó không?",
    "Nếu có thể ăn một món suốt một tuần, bạn chọn món gì?",
    "Điều gì ở những ngày đầu bên nhau mà bạn thấy nhớ?",
    "Điều gì người kia làm khiến bạn thấy được quan tâm?",
    "Bạn muốn cùng người kia thử một môn thể thao hay trò chơi nào?",
    "Nếu được viết một cuốn sách về hai đứa, tên sách là gì?",
    "Một kỷ niệm tưởng nhỏ nhưng bạn nhớ rất rõ là gì?",
    "Bạn muốn người kia hiểu thêm điều gì về mình?",
    "Bạn hình dung chuyến đi xa đầu tiên của hai đứa ra sao?",
    "Nếu mỗi ngày có thêm một giờ, bạn dùng giờ đó để làm gì?",
    "Một lời nói của người kia từng làm bạn ấm lòng là gì?",
    "Điều gì ở người kia luôn làm bạn thấy dễ chịu?",
    "Điều gì bạn mong hai đứa làm được cùng nhau trong ba năm tới?",
    "Nếu hai đứa đổi vai cho nhau một ngày, bạn sẽ làm gì đầu tiên?",
    "Khi nào bạn thấy tự hào về người kia nhất?",
    "Món quà vui nhất bạn từng nhận hoặc từng tặng là gì?",
    "Bạn mơ về một buổi tối đặc biệt chỉ có hai đứa như thế nào?",
    "Nếu được ăn tối ở bất kỳ đâu trên thế giới, bạn chọn nơi nào?"
  ];

  const DAILY_QUESTIONS = freezeAll(DAILY_TEXTS.map((text, index) => ({
    id: "q-" + String(index + 1).padStart(3, "0"),
    text: text
  })));

  // "Bạn chọn gì?": each pair is shown as "<a> hay <b>?". Appended to only, like the daily questions.
  const PICK_PAIRS = [
    ["Đi biển", "Đi núi"],
    ["Nấu ăn ở nhà", "Đi ăn ngoài"],
    ["Xem phim cả ngày", "Dạo phố cả ngày"],
    ["Dậy sớm đón bình minh", "Ngủ nướng đến trưa"],
    ["Cà phê buổi sáng", "Trà buổi tối"],
    ["Đi chơi xa cuối tuần", "Ở nhà thật thư thả"],
    ["Nhận một lá thư tay", "Nhận một bài hát tặng riêng"],
    ["Ăn đồ ngọt", "Ăn đồ mặn"],
    ["Mùa hè nắng", "Mùa đông se lạnh"],
    ["Cắm trại ngoài trời", "Nghỉ ở khách sạn nhỏ"],
    ["Đi xe máy dạo phố", "Đi bộ chậm rãi"],
    ["Chơi trò chơi cùng nhau", "Xem phim cùng nhau"],
    ["Một bữa tối nến lung linh", "Một buổi picnic ngoài công viên"],
    ["Biết trước bất ngờ", "Được bất ngờ thật sự"],
    ["Hẹn hò ở nơi mới", "Quay lại quán quen"],
    ["Nghe nhạc sôi động", "Nghe nhạc nhẹ nhàng"],
    ["Làm vườn nhỏ trên ban công", "Nuôi một bé mèo"],
    ["Tự tay làm quà", "Cùng nhau đi chọn quà"],
    ["Chụp thật nhiều ảnh", "Chỉ ngắm và nhớ trong lòng"],
    ["Đi du lịch trong nước", "Đi du lịch nước ngoài"],
    ["Một cái ôm thật chặt", "Một cái nắm tay thật lâu"],
    ["Ăn sáng thật muộn", "Ăn khuya thật vui"],
    ["Tập thể dục cùng nhau", "Nằm dài đọc sách cùng nhau"],
    ["Trang trí nhà theo mùa", "Giữ căn nhà đơn giản"],
    ["Đi chợ sớm cùng nhau", "Đặt đồ ăn về nhà"],
    ["Ngắm sao đêm", "Ngắm hoàng hôn"],
    ["Học một món mới", "Học một điệu nhảy mới"],
    ["Cùng nhau dọn nhà", "Cùng nhau đi mua sắm"],
    ["Nhắn tin cả ngày", "Gặp nhau cuối ngày"],
    ["Đi xem hòa nhạc", "Đi xem triển lãm"],
    ["Uống nước ép trái cây", "Uống sinh tố"],
    ["Một chuyến đi bất chợt", "Một chuyến đi lên kế hoạch kỹ"],
    ["Nhớ ngày kỷ niệm bằng bó hoa", "Nhớ ngày kỷ niệm bằng bữa tối ngon"],
    ["Mưa rơi ngoài cửa sổ", "Nắng vàng ngoài cửa sổ"],
    ["Cùng nhau trồng một cái cây", "Cùng nhau viết một cuốn nhật ký"],
    ["Ăn bánh mì buổi sáng", "Ăn phở buổi sáng"],
    ["Hát karaoke cùng nhau", "Nhảy múa trong phòng khách"],
    ["Nhà gần biển", "Nhà gần rừng thông"],
    ["Ngồi quán vỉa hè", "Ngồi quán có máy lạnh"],
    ["Chụp ảnh cùng nhau mỗi tháng", "Viết một dòng nhật ký mỗi tuần"]
  ];

  const PICK_QUESTIONS = freezeAll(PICK_PAIRS.map((pair, index) => ({
    id: "p-" + String(index + 1).padStart(3, "0"),
    a: pair[0],
    b: pair[1]
  })));

  const TRUTH_TEXTS = [
    "Lần đầu gặp, bạn để ý điều gì ở người kia trước tiên?",
    "Điều gì ở người kia khiến bạn thấy bình yên nhất?",
    "Bạn từng lo lắng điều gì khi mới quen người kia?",
    "Khoảnh khắc nào bạn muốn giữ lại mãi trong trí nhớ?",
    "Bạn thích nhất điều gì trong cách người kia chăm sóc bạn?",
    "Có điều nhỏ nào người kia làm mà bạn thầm cảm ơn không?",
    "Bạn mong hai đứa sẽ cùng làm gì vào năm sau?",
    "Bữa ăn nào cùng người kia khiến bạn nhớ nhất?",
    "Bạn thấy mình thay đổi thế nào kể từ khi có người kia?",
    "Bạn muốn người kia hiểu thêm điều gì về bạn?",
    "Nơi nào bạn muốn người kia dẫn bạn đến một lần?",
    "Điều gì khiến bạn bật cười mỗi khi nghĩ đến người kia?",
    "Bạn đã từng muốn nói lời cảm ơn nào mà chưa kịp nói?",
    "Món quà nào từ người kia bạn giữ gìn nhất?",
    "Bạn thấy hai đứa giống nhau ở điểm nào nhất?",
    "Một ngày trọn vẹn với người kia, bạn muốn làm gì?",
    "Bạn thích nghe người kia gọi bạn bằng cái tên nào nhất?",
    "Điều gì ở hai đứa mà bạn muốn giữ nguyên mãi?",
    "Bạn tự hào nhất về điều gì mà hai đứa đã cùng vượt qua?",
    "Nếu viết một câu cho người kia lúc này, bạn sẽ viết gì?"
  ];

  const DARE_TEXTS = [
    "Nhìn vào mắt người kia và kể ba điều bạn biết ơn người ấy.",
    "Ôm người kia thật chặt trong mười giây.",
    "Hát một đoạn bài hát yêu thích tặng người kia.",
    "Viết một tin nhắn ngắn đáng yêu rồi đọc to cho người kia nghe.",
    "Massage vai cho người kia trong hai phút.",
    "Kể lại buổi hẹn đầu tiên bằng giọng của một người dẫn chuyện.",
    "Khen người kia ba điều khác nhau mà bạn chưa từng nói.",
    "Vẽ chân dung người kia trong một phút, xấu đẹp không quan trọng.",
    "Nhảy một điệu thật ngố cùng người kia.",
    "Pha một thức uống nhỏ cho người kia.",
    "Làm một cử chỉ trái tim bằng tay và giữ trong năm giây.",
    "Kể một kỷ niệm vui của hai đứa trong ba câu.",
    "Nắm tay người kia và ước một điều cho hai đứa.",
    "Đọc to một câu thật dễ thương bằng giọng em bé.",
    "Cùng nhau chụp một tấm ảnh với biểu cảm hài hước nhất.",
    "Bắt chước dáng đi của người kia cho người ấy xem.",
    "Nói lời chúc ngủ ngon thật dịu dàng như thể trời đã khuya.",
    "Đặt cho người kia một biệt danh mới thật đáng yêu.",
    "Cùng nhau kể ba điều mong chờ trong tuần này.",
    "Viết một lời hứa nhỏ cho người kia lên một mẩu giấy."
  ];

  const TRUTH_CARDS = freezeAll(TRUTH_TEXTS.map((text, index) => ({ id: "t-" + String(index + 1).padStart(3, "0"), text: text })));
  const DARE_CARDS = freezeAll(DARE_TEXTS.map((text, index) => ({ id: "d-" + String(index + 1).padStart(3, "0"), text: text })));

  root.DAILY_QUESTIONS = DAILY_QUESTIONS;
  root.PICK_QUESTIONS = PICK_QUESTIONS;
  root.TRUTH_CARDS = TRUTH_CARDS;
  root.DARE_CARDS = DARE_CARDS;
})(typeof window !== "undefined" ? window : this);
