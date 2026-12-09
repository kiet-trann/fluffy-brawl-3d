# 🐾 FLUFFY BRAWL 3D — Đại Chiến Thú Bông Online

Game đấu trường thú bông 3D lấy cảm hứng từ **Party Animals**, hỗ trợ **2–8 người chơi Online qua WebRTC P2P** (không cần backend server riêng — đẩy thẳng lên **Vercel** miễn phí!).

## Tính năng nổi bật
- **6 Thú Bông 3D biểu cảm:** Nemo Corgi, Mochi Mèo, Quack Vịt, Dino Mập, Sharky Béo, Pao Gấu Trúc.
- **2 Chế độ & 4 Đấu trường biến đổi:**
  - **Sinh Tồn Độc Lập (Last Stand):** *Tàu Ngầm Đắm* (nước dâng + van hơi nước đẩy bay), *Tảng Băng Nứt* (băng trơn + từng ô lục giác nứt rơi). Người bị loại biến thành **Khán giả ném bom/chuối từ trên trời** phá rối!
  - **Chia Team (Đỏ vs Xanh):** *Cướp Kẹo Khổng Lồ (Gummy Heist)* và *Đá Bóng Thú Cưng (Beast Ball 3D)*.
- **Cân bằng Vui & Tư duy:** Thanh **Stamina** (đấm/húc bừa sẽ kiệt sức dễ bị hạ gục), hệ thống **Choáng (KO) -> Khiêng lên đầu -> Ném xuống vực**, cùng **5 vũ khí/đạo cụ chiến thuật** (*Chảo rán choáng ngay*, *Súng đóng băng*, *Bom hẹn giờ ném qua lại*, *Gậy bóng chày*, *Bẫy vỏ chuối*).
- **Tự thêm Bot AI thông minh:** Chơi 1 mình test game hoặc thêm bot cho đủ 5–6 con thú.

## Phím điều khiển (Laptop / PC)
- `W A S D` / `Mũi tên`: Di chuyển
- `J` / `Chuột trái`: Đấm / Dùng vũ khí
- `K` / `E` / `Chuột phải`: Nhặt đồ / Khiêng đối thủ bị choáng / Ném
- `Shift` / `L`: Lao húc đầu / Dropkick (tốn Stamina)
- `Space`: Nhảy / Bấm liên tục để tỉnh nhanh khi bị choáng hoặc thoát khỏi tay đối thủ

## Chạy thử trên máy (Local)
```bash
npm install
npm run dev
```

## Đẩy lên Vercel chơi Online với cả phòng
1. Push thư mục `fluffy-brawl-3d` lên GitHub (hoặc chạy `npx vercel` ngay trong thư mục này).
2. Trên **Vercel**, import repo (nếu nằm trong repo chung, đặt **Root Directory** là `fluffy-brawl-3d`).
3. Bấm **Deploy** — xong! Gửi link Vercel cho cả phòng, 1 người bấm **Tạo Phòng Online** → bấm **Link Mời** gửi bạn bè vào chiến!
