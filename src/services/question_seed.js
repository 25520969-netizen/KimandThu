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

  root.DAILY_QUESTIONS = DAILY_QUESTIONS;
})(typeof window !== "undefined" ? window : this);
