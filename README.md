# STEMotionFE

## Xem trước và xuất MP4

Remotion Player chạy trong trình duyệt để người dùng xem trước video. Khi người dùng bấm **Render**, FE gửi yêu cầu đến Backend API. Backend chuyển job cho service riêng `STEMotion_RENDER`, nơi worker xuất file MP4.

- **Local:** Khi chạy backend và worker trên cùng máy để test, backend mặc định gọi worker tại `http://localhost:4000`. Máy đang chạy worker thực hiện việc xuất video.
- **Bản web:** Backend gọi render service tại địa chỉ cấu hình qua `RENDER_SERVICE_URL`. Video được xuất trên máy chạy worker đó.

Phần dùng chung giữa Player và worker là mã composition trong `src/remotion`, mô tả cảnh, bố cục và chuyển động của video.
