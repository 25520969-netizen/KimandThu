/**
 * Built-in date ideas (Hẹn hò). Content lives only in code: ids are stable forever so that
 * "favourite" and "hidden" state records keep pointing at the same idea. Everything is frozen.
 */
(function (root) {
  "use strict";

  function freezeAll(list) {
    list.forEach((item) => Object.freeze(item));
    return Object.freeze(list);
  }

  const DATE_IDEA_CATEGORIES = freezeAll([
    { id: "an-uong", label: "Ăn uống" },
    { id: "ngoai-troi", label: "Ngoài trời" },
    { id: "o-nha", label: "Ở nhà" },
    { id: "sang-tao", label: "Sáng tạo" },
    { id: "dac-biet", label: "Dịp đặc biệt" }
  ]);

  const DATE_IDEA_BUDGETS = freezeAll([
    { id: "tiet-kiem", label: "Tiết kiệm" },
    { id: "vua-phai", label: "Vừa phải" },
    { id: "thoai-mai", label: "Thoải mái" }
  ]);

  const DATE_IDEA_SEED = freezeAll([
    { id: "seed-001", title: "Ăn sáng muộn ở một quán mới", category: "an-uong", budget: "tiet-kiem", note: "Chọn quán chưa ghé bao giờ, gọi mỗi đứa một món để chia nhau." },
    { id: "seed-002", title: "Đi ăn vặt hết một con phố", category: "an-uong", budget: "tiet-kiem", note: "Mỗi quán chỉ gọi một món nhỏ, ăn đến khi no thì dừng." },
    { id: "seed-003", title: "Thử một món lạ", category: "an-uong", budget: "tiet-kiem", note: "Chọn món cả hai chưa từng ăn rồi cùng chấm điểm." },
    { id: "seed-004", title: "Cà phê và đọc sách", category: "an-uong", budget: "tiet-kiem", note: "Mỗi đứa mang một cuốn, ngồi cạnh nhau đến chiều." },
    { id: "seed-005", title: "Đi chợ đêm", category: "an-uong", budget: "tiet-kiem", note: "Tìm món ngon và một thứ nhỏ xinh để mang về." },
    { id: "seed-006", title: "Buffet lẩu cuối tuần", category: "an-uong", budget: "vua-phai", note: "Đi vào giờ vắng để ngồi lâu và nói chuyện thoải mái." },
    { id: "seed-007", title: "Trà chiều ở quán có view đẹp", category: "an-uong", budget: "vua-phai", note: "Chọn chỗ ngồi cạnh cửa sổ, tắt thông báo điện thoại." },
    { id: "seed-008", title: "Bữa tối nhà hàng yên tĩnh", category: "an-uong", budget: "thoai-mai", note: "Đặt bàn trước và mặc đẹp một chút." },
    { id: "seed-009", title: "Picnic hoàng hôn ở công viên", category: "ngoai-troi", budget: "tiet-kiem", note: "Mang đệm, trái cây và nước, ngồi đến khi lên đèn." },
    { id: "seed-010", title: "Đạp xe quanh hồ", category: "ngoai-troi", budget: "tiet-kiem", note: "Thuê hai chiếc xe, đạp thong thả và dừng lại chụp ảnh." },
    { id: "seed-011", title: "Đi dạo phố không cần bản đồ", category: "ngoai-troi", budget: "tiet-kiem", note: "Rẽ theo cảm hứng, thấy gì hay thì dừng lại." },
    { id: "seed-012", title: "Ngắm bình minh", category: "ngoai-troi", budget: "tiet-kiem", note: "Dậy sớm, mang áo khoác và một bình nước nóng." },
    { id: "seed-013", title: "Một ngày ở thảo cầm viên", category: "ngoai-troi", budget: "vua-phai", note: "Đi sớm cho mát, mang đồ ăn nhẹ." },
    { id: "seed-014", title: "Chuyến đi trong ngày ra ngoại ô", category: "ngoai-troi", budget: "vua-phai", note: "Chọn một thị trấn gần, đi sáng về tối." },
    { id: "seed-015", title: "Chụp ảnh film ở một khu phố", category: "ngoai-troi", budget: "vua-phai", note: "Mỗi đứa chụp cho đứa kia hai mươi tấm." },
    { id: "seed-016", title: "Cắm trại một đêm", category: "ngoai-troi", budget: "thoai-mai", note: "Chọn chỗ có người quen đường và chuẩn bị đèn pin." },
    { id: "seed-017", title: "Nấu bữa tối cùng nhau", category: "o-nha", budget: "tiet-kiem", note: "Mỗi đứa chọn một món, cùng đi chợ rồi cùng nấu." },
    { id: "seed-018", title: "Đêm phim ở nhà", category: "o-nha", budget: "tiet-kiem", note: "Chọn phim luân phiên, thêm bỏng ngô và chăn." },
    { id: "seed-019", title: "Chơi board game cả buổi tối", category: "o-nha", budget: "tiet-kiem", note: "Ai thua rửa bát." },
    { id: "seed-020", title: "Spa tại nhà", category: "o-nha", budget: "tiet-kiem", note: "Đắp mặt nạ, bóp vai cho nhau, bật nhạc nhẹ." },
    { id: "seed-021", title: "Làm bánh cùng nhau", category: "o-nha", budget: "tiet-kiem", note: "Chọn công thức đơn giản và cùng trang trí." },
    { id: "seed-022", title: "Sắp xếp lại một góc nhỏ", category: "o-nha", budget: "tiet-kiem", note: "Đổi chỗ vài món đồ và thêm một chậu cây." },
    { id: "seed-023", title: "Đêm chơi game đôi", category: "o-nha", budget: "tiet-kiem", note: "Chọn một trò hợp tác và cùng phá đảo." },
    { id: "seed-024", title: "Vẽ chân dung cho nhau", category: "sang-tao", budget: "tiet-kiem", note: "Không cần đẹp, chỉ cần vui." },
    { id: "seed-025", title: "Làm album ảnh giấy", category: "sang-tao", budget: "vua-phai", note: "In ảnh cũ và dán thành một cuốn nhỏ." },
    { id: "seed-026", title: "Học một điệu nhảy theo video", category: "sang-tao", budget: "tiet-kiem", note: "Tập đến khi cả hai cười được thì thôi." },
    { id: "seed-027", title: "Viết thư cho hai đứa của năm sau", category: "sang-tao", budget: "tiet-kiem", note: "Cất vào hộp và hẹn năm sau mở ra." },
    { id: "seed-028", title: "Học làm gốm", category: "sang-tao", budget: "vua-phai", note: "Mỗi đứa nặn một chiếc cốc cho đứa kia." },
    { id: "seed-029", title: "Quay một video ngắn về hôm nay", category: "sang-tao", budget: "tiet-kiem", note: "Quay vài giây mỗi giờ rồi ghép lại." },
    { id: "seed-030", title: "Tự làm thiệp hoặc quà nhỏ", category: "sang-tao", budget: "tiet-kiem", note: "Làm bằng tay, viết vài dòng bên trong." },
    { id: "seed-031", title: "Bữa tối bất ngờ", category: "dac-biet", budget: "thoai-mai", note: "Một đứa lên kế hoạch, đứa kia chỉ cần xuất hiện." },
    { id: "seed-032", title: "Kỷ niệm cột mốc ngày yêu", category: "dac-biet", budget: "tiet-kiem", note: "Xem lại ảnh cũ và viết ra điều biết ơn nhau." },
    { id: "seed-033", title: "Đi xem hòa nhạc hoặc kịch", category: "dac-biet", budget: "thoai-mai", note: "Đặt vé sớm và mặc đẹp." },
    { id: "seed-034", title: "Nghỉ cuối tuần ở một nơi mới", category: "dac-biet", budget: "thoai-mai", note: "Chọn chỗ gần, đi chậm và không lên lịch dày." },
    { id: "seed-035", title: "Hộp kỷ niệm của hai đứa", category: "dac-biet", budget: "tiet-kiem", note: "Gom vé, ảnh và vật nhỏ rồi niêm phong lại." },
    { id: "seed-036", title: "Một ngày làm theo ý của người kia", category: "dac-biet", budget: "vua-phai", note: "Hôm nay một đứa chọn, lần sau đổi lại." }
  ]);

  root.DATE_IDEA_CATEGORIES = DATE_IDEA_CATEGORIES;
  root.DATE_IDEA_BUDGETS = DATE_IDEA_BUDGETS;
  root.DATE_IDEA_SEED = DATE_IDEA_SEED;
})(typeof window !== "undefined" ? window : this);
