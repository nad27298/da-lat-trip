# DA LAT TRIP 2026

Website lịch trình Đà Lạt 12–15/12/2026 cho 6 người. HTML5, CSS3, Vanilla JavaScript ES Modules; không framework, npm hoặc build step. Chạy trên GitHub Pages tại `/da-lat-trip/`.

## Chạy local

ES Modules cần HTTP server, không mở bằng `file://`:

```sh
python3 -m http.server 8000
```

Mở [localhost:8000](http://localhost:8000). Python chỉ phục vụ file tĩnh để xem local, không phải backend của website.

## Chức năng

- Hero, overview, timeline 4 ngày, gallery, food guide, route Google Maps, outfit và checklist cá nhân.
- Đồng hồ đếm ngược và tiến độ chuyến đi tính theo đồng hồ thiết bị, với các mốc cố định theo giờ Việt Nam.
- Thời tiết Đà Lạt theo ngày và theo giờ, đồng bộ với bộ lọc ngày trong lịch trình.
- Tabs ngày, lọc optional/backup, tìm kiếm và lọc catalog, chi tiết địa điểm.
- Bật **Chỉnh sửa** để thêm/sửa/xóa hoạt động, đổi nhà hàng, đổi ngày và di chuyển lên/xuống.
- Thêm/sửa địa điểm hoặc quán; **+ Vào lịch** có thể dùng cùng địa điểm cho nhiều ngày. Tên/địa chỉ catalog dùng chung.
- Form hoạt động có thể tạo nhanh địa điểm. Địa điểm được lưu trước; nếu lưu hoạt động thất bại, địa điểm vẫn còn trong catalog để chọn lại.
- Ghi chú chung, outfit, thông tin xe có thể sửa. Checklist và hoàn thành hoạt động chỉ lưu riêng từng trình duyệt.
- Xuất/nhập JSON với schema validation, khôi phục local về seed có xác nhận.
- Local Mode lưu dữ liệu trên trình duyệt khi đặt `enabled: false`. Link chia sẻ không mang theo dữ liệu local.
- Cloud Mode đồng bộ qua Firestore, kiểm tra xung đột theo revision và xác nhận lưu từ máy chủ. Hỗ trợ seed khi cloud trống và sao lưu/khôi phục JSON.

## Thời tiết Đà Lạt

Khung thời tiết nằm dưới bộ lọc ngày. Trên mobile, bốn thẻ xếp hai cột. Mở **Xem theo giờ** để thẻ dùng hết chiều rộng khung và vuốt ngang qua các mốc. Ngày 2 và 3 có lối tắt **05:00 · Săn mây** khi mốc đó còn trong dải dự báo.

- **Trước 12:30 ngày 12/12/2026:** Hiện dự báo cho từng ngày trong lịch. Các ngày ngoài phạm vi API hiện **Chưa đến hạn dự báo**. Dự báo xa được đánh dấu để dễ nhận biết.
- **Từ 12:30 ngày 12/12 đến trước 14:30 ngày 15/12:** Ngày hiện tại có điều kiện thời tiết theo mô hình và dự báo các giờ còn lại. Mẫu từ 15 phút trở lên hiện **Lần gần nhất**. Các ngày tiếp theo vẫn có dự báo. Ngày đã qua được ẩn. Tất cả mốc dùng giờ Việt Nam (UTC+7).
- **Từ 14:30 ngày 15/12:** Khung ẩn và dừng gửi yêu cầu dự báo mới.

Website lấy dữ liệu trực tiếp từ [Open-Meteo](https://open-meteo.com/en/docs) cho khu vực trung tâm Đà Lạt. Dự báo ở cấp khu vực, nên điều kiện tại các điểm săn mây có thể khác. Khung có liên kết tới [cảnh báo khí tượng thủy văn](https://nchmf.gov.vn/).

Dữ liệu thời tiết được lưu riêng trong trình duyệt. Khung làm mới sau 60 phút trước chuyến đi, sau 15 phút trong chuyến đi và khi qua nửa đêm. Khi mất mạng hoặc API lỗi, khung dùng bản đã lưu nếu có và hiển thị giờ cập nhật. Thời tiết hoạt động độc lập với Firebase.

## Cấu trúc

```text
index.html                     Semantic layout
css/styles.css                 Theme, responsive, reduced motion
js/app.js                      Render, forms, filters, interactions
js/weather.js                  Open-Meteo, cache và hiển thị dự báo
js/data/seed.js                Lịch, catalog, ghi chú ban đầu
js/data/schema.js              Kiểm tra record và backup JSON
js/data/images.js              Ảnh có nguồn và giấy phép
js/firebase-config.js          Firebase Web Config và chọn Cloud/Local Mode
js/storage/local.js            localStorage, revision, cross-tab updates
js/storage/firestore.js        Transactions và realtime listeners
js/storage/repository.js       Chọn adapter, không tự fallback từ cloud sang local
assets/favicon.svg
assets/spots/                  Ảnh local có thể thêm sau
tests/verify.mjs                Kiểm tra dữ liệu và local adapter
firebase/firestore.rules        Collaborative, giới hạn path và schema
firebase/firestore.readonly.rules
FIREBASE_SETUP.md               Setup, backup/restore, read-only
```

## Firebase Spark

Làm theo [FIREBASE_SETUP.md](FIREBASE_SETUP.md). Dùng project riêng, Firestore Standard, Spark. Không cần Authentication, Functions, Storage hoặc service account. Cấu hình hiện tại chọn Cloud Mode. Khi cần chạy riêng với dữ liệu trình duyệt, đặt `enabled: false` trong bản cấu hình local.

Public write cho phép cả người ngoài sửa dữ liệu nếu biết endpoint. Rules giới hạn path và dữ liệu, không kiểm soát thành viên nhóm hay ngăn hoàn toàn spam/quota. Không lưu thông tin nhạy cảm.

## GitHub Pages

1. Đưa bản phát hành lên nhánh Pages đang sử dụng. Đưa `index.html`, CSS, `js/weather.js` và các ES Modules đã đổi version vào cùng commit.
2. **Settings → Pages → Deploy from a branch** → nhánh chứa mã → **/ (root)** → **Save**.
3. Chờ deployment hoàn tất. Mở [nad27298.github.io/da-lat-trip](https://nad27298.github.io/da-lat-trip/).

Giữ các thư mục cạnh `index.html`. Đường dẫn CSS/JS/assets đều tương đối. `.nojekyll` bỏ qua Jekyll; không có bước build.

## Sau chuyến đi

Xuất bản sao cloud, publish `firebase/firestore.readonly.rules` trong Firebase Console, rồi đặt `readOnly: true` trong `js/firebase-config.js` và tự deploy cập nhật UI. Chi tiết từng bước ở [FIREBASE_SETUP.md](FIREBASE_SETUP.md). Ngày 15/12 qua đi không tự đổi rules.

## Dữ liệu và ảnh

Lịch là bản nháp từ brief. Chưa xác minh giờ mở cửa, giá, thời gian hạ cánh, xe và nhiều địa chỉ quán. Khung tham quan hồ không phải dự báo hoàng hôn. Không có tọa độ đoán hoặc marker giả; route dùng Google Maps Search/Directions và cần kiểm tra cơ sở thật.

Ảnh mặc định gồm Hồ Tuyền Lâm, ga Đà Lạt, Hồ Xuân Hương, đồi chè Cầu Đất, chùa Linh Phước, Thiền viện Trúc Lâm, chợ đêm và Thung lũng Tình Yêu. Ảnh Wikimedia Commons được ghi nguồn/tác giả/giấy phép trong `js/data/images.js`, hiển thị credit hero và trong chi tiết địa điểm. Không có ảnh phù hợp sẽ hiển thị gradient có nhãn; không dùng ảnh nơi khác gán cho quán. Ảnh bên ngoài cần mạng; font có system/Georgia fallback. Khi thêm ảnh local cần bảo đảm quyền sử dụng và ghi credit.

## Giới hạn vận hành

- localStorage phụ thuộc quyền và dung lượng trình duyệt. Sao lưu JSON trước khi xóa dữ liệu trình duyệt.
- Cloud cần Web Config và rules do chủ project tự triển khai. Không có private credential trong frontend.
- Khi xung đột, form giữ nội dung nhưng không ghi đè: đóng/mở lại để xem revision mới rồi áp dụng chỉnh sửa.
- Local Mode dùng Web Locks để tuần tự hóa thao tác ghi giữa các tab cùng origin. Cần trình duyệt hỗ trợ Web Locks qua HTTPS hoặc localhost; nếu không hỗ trợ, thao tác lưu sẽ bị chặn để tránh ghi đè. Các tab cần tải lại phiên bản mới để cùng sử dụng khóa.
- Import/reset Local Mode đổi dấu phiên bản dữ liệu và chặn lưu từ các form đã mở trước đó, kể cả khi ID/revision trùng nhau. Dấu phiên bản chỉ nằm trong bộ nhớ local; định dạng JSON xuất/nhập giữ nguyên.
- Khi offline, cloud không nhận lưu mới; form giữ nội dung để thử lại. Không có hàng đợi offline tự động.
- Import cloud thay thế toàn bộ dữ liệu và yêu cầu hai bước xác nhận. Giới hạn 400 tổng document cũ+mới cho một restore nguyên tử; thích hợp chuyến đi nhỏ.
- Seed cloud chỉ dùng bản seed trong source khi cloud trống; localStorage không tự tải lên cloud.
- Không có thư viện map, dependency animation hay analytics. Firebase SDK tải từ CDN chính thức chỉ trong Cloud Mode.

## Kiểm tra kỹ thuật

Không cần cài dependency. Script kiểm tra local cần Node hỗ trợ ES Modules và Web Locks (`navigator.locks`):

```sh
node tests/verify.mjs
```

Kiểm tra seed/schema, local CRUD, conflict, refresh, JSON roundtrip, lỗi quota và đường dẫn tương đối. Không thay thế kiểm thử trình duyệt hoặc Firestore thực.

Khung thời tiết đã được kiểm tra trên Chrome localhost với Open-Meteo thật: đủ dữ liệu ngày và 24 mốc giờ cho 12–15/12/2026 tại thời điểm kiểm tra. Các lượt kiểm tra viewport 320, 375 và 390 px xác nhận nhãn hiển thị đầy đủ và dải giờ vuốt ngang mà không làm tràn trang. Đồng hồ và dự báo giả lập xác nhận luồng làm mới qua nửa đêm, nhãn theo tuổi mẫu, giữ focus khi cập nhật và chuyển focus về **Xem theo giờ** khi mốc 05:00 hết hạn.

Nhật ký kiểm thử các đợt trước: [VERIFICATION.md](VERIFICATION.md).

## Cache busting khi cập nhật GitHub Pages

CSS, JavaScript entry point và toàn bộ import module nội bộ (kể cả dynamic import Firestore) dùng cùng query `?v=<version>`. Query của entry point không tự truyền xuống các ES Modules, nên import nội bộ cũng cần version. Firebase SDK CDN đã có phiên bản cố định trong URL và được giữ nguyên.

Version hiện tại: `20261203-9`.

Mỗi lần phát hành thay đổi CSS/JS hoặc Firebase config, chạy từ thư mục project:

```sh
python3 scripts/bump-version.py
```

Script tự tăng hậu tố version hiện tại (ví dụ `20261116-1` → `20261116-2`) và đồng bộ CSS, JavaScript entry point cùng mọi import/export module nội bộ trong `js/`, kể cả dynamic import dùng chuỗi literal. Import nội bộ mới chưa có query cũng được bổ sung. URL CDN bên ngoài được giữ nguyên.

Có thể chỉ định version:

```sh
python3 scripts/bump-version.py 20261212-1
```

Script dùng thư viện chuẩn Python 3, tìm project theo vị trí script nên cũng chạy được từ thư mục khác qua đường dẫn tuyệt đối. Không cần npm/build step, không tạo Service Worker, không commit/push. Với import động tính URL bằng biểu thức, cần tự đưa version vào URL; script chỉ xử lý module specifier là chuỗi literal. Chạy script sau khi sửa code và trước khi tự commit/push; cùng bản phát hành vẫn tận dụng cache. Các đường dẫn giữ tương đối, tương thích `/da-lat-trip/`.

## Plan thay thế ngày 19/11/2026

Seed hiện tại dùng bảng mới của nhóm: ngày 13/12 săn mây Đa Phú; ngày 14/12 Cầu Đất và IYASHI; ngày 15/12 Thôn 13/Tà Nung linh hoạt trước chuyến bay 14:30. Các mục “hoặc/có thể” giữ đúng trạng thái lựa chọn; không tự chia giờ chi tiết trong một khung buổi. 150.000đ thuê xe máy và 350.000đ xe sân bay chỉ là tham khảo, chưa tính tổng hoặc coi là giá mỗi người.

File [data/plan-20261119.json](data/plan-20261119.json) đúng schema để nhập qua website, thay toàn bộ bốn collection. Đã lưu bản cloud trước thay vào `backups/cloud-before-plan-20261119.json` tại máy làm việc; thư mục `backups/` được Git bỏ qua. Chỉ khôi phục khi cần, không tự nhập lại đè chỉnh sửa mới của nhóm.

Sau khi tự sửa seed, xuất file JSON nhập lại bằng một lệnh (Node 22+, không npm/build):

```sh
node scripts/export-seed.mjs data/trip-plan.json
```

Lệnh chỉ xuất JSON và kiểm tra schema; không ghi cloud. Dùng **Chỉnh sửa → Nhập JSON**, đọc cảnh báo và gõ `RESTORE` để thay dữ liệu cloud. Cần xuất bản sao hiện tại trước. Metadata ngày/theme/route và ảnh overview vẫn lấy từ seed trong source, nên thay metadata cần deploy code cùng bản data. Import JSON chỉ cập nhật activities/places/restaurants/notes.

## Thao tác lịch trình

- Trong Chỉnh sửa, dùng nút thêm ở đầu/cuối mỗi ngày để chọn sẵn đúng ngày. “Thêm bên dưới” chọn sẵn cả ngày và vị trí sau hoạt động đó. Form vẫn cho đổi ngày/vị trí trước khi lưu.
- Nút nổi lấy ngày đang xem trong timeline; nếu chưa có ngữ cảnh, form yêu cầu chọn ngày, không mặc định Ngày 1. Tabs ngày được giữ dưới header khi cuộn.
- Thứ tự là thứ tự thủ công. Đổi giờ không tự sắp xếp lại; dùng Lên/Xuống hoặc vị trí chèn. Sắp xếp lưu nguyên tử, kiểm tra revision và báo conflict nếu lịch đã thay đổi.
- Ghi chú/phương án khác có thể mở rộng; ghi chú di chuyển/khách sạn vẫn hiển thị để không bỏ sót lịch sân bay. Checkbox hoàn thành chỉ lưu trên trình duyệt.
- Đóng form có thay đổi chưa lưu sẽ hỏi xác nhận. Khi lưu lỗi/conflict, form giữ nội dung và có bản nháp để sao chép; không tự ghi đè phiên bản mới.
- Sửa catalog giữ các ảnh phụ. Link Maps Search do seed tự tạo được cập nhật khi đổi tên/địa chỉ; link nhập riêng được giữ. Tiêu đề hoạt động tự đặt vẫn có thể chỉnh độc lập với tên địa điểm đang gắn.
- Overview lấy số hoạt động/địa điểm từ lịch hiện tại. Map giữ các lần quay lại một điểm, theo bộ lọc tùy chọn và chia các route dài thành chặng nối tiếp.
