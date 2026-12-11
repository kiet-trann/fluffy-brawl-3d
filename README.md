<div align="center">

# FLUFFY BRAWL 3D

**Đấu trường vật lý thú bông 3D nhiều người chơi ngay trên trình duyệt.**  
*Không cần tải game · Không cần tạo tài khoản · Mở link là chiến cùng cả phòng trong 2 giây.*

<h3>
  <a href="https://fluffy-brawl-3d.vercel.app/">▶ CHƠI NGAY TRỰC TUYẾN — fluffy-brawl-3d.vercel.app</a>
</h3>

<p>
  <a href="https://fluffy-brawl-3d.vercel.app/"><img src="https://img.shields.io/badge/Play_Live-fluffy--brawl--3d.vercel.app-F59E0B?style=flat-square&labelColor=0F172A" alt="Play Live on Vercel" /></a>
  <img src="https://img.shields.io/badge/Players-2--8_Online-0EA5E9?style=flat-square&labelColor=0F172A" alt="2-8 Players Online" />
  <img src="https://img.shields.io/badge/Engine-Three.js_+_cannon--es-10B981?style=flat-square&labelColor=0F172A" alt="Three.js + cannon-es" />
  <img src="https://img.shields.io/badge/Netcode-Native_WebRTC_UDP_+_WSS_Relay-6366F1?style=flat-square&labelColor=0F172A" alt="Dual-Layer UDP Transport" />
  <img src="https://img.shields.io/badge/Stack-React_19_+_TypeScript_+_Vite_8-0F172A?style=flat-square&labelColor=F59E0B" alt="React 19 + TypeScript + Vite 8" />
  <a href="https://github.com/kiet-trann"><img src="https://img.shields.io/badge/Author-Kiet_Tran_%28@kiet--trann%29-0F172A?style=flat-square&labelColor=F8FAFC" alt="Author Kiet Tran" /></a>
</p>

<p>
  <a href="#điểm-nổi-bật">Điểm nổi bật</a> •
  <a href="#đấu-trường">Đấu trường</a> •
  <a href="#bộ-sưu-tập-thú-bông--vũ-khí">Thú bông &amp; Vũ khí</a> •
  <a href="#cơ-chế-chiến-đấu">Cơ chế chiến đấu</a> •
  <a href="#điều-khiển">Điều khiển</a> •
  <a href="#kiến-trúc-kỹ-thuật">Kiến trúc</a> •
  <a href="#khởi-chạy--triển-khai">Triển khai</a> •
  <a href="#tác-giả--bản-quyền">Bản quyền</a>
</p>

<br />

<img src="docs/screenshots/home.png" alt="Fluffy Brawl 3D — Sảnh chính AAA Party Game với góc quay Hero 3D cận cảnh" width="100%" />

</div>

---

## Giới thiệu

**Fluffy Brawl 3D** là tựa game party brawler 3D trên nền web lấy cảm hứng từ *Party Animals*, được thiết kế dành riêng cho nhóm bạn 2–8 người chơi chung trên Laptop/PC và điện thoại. Game kết hợp mô phỏng vật lý thân cứng 3D (`cannon-es`), phong cách giao diện **AAA Party Game (Sunlit Toy-Porcelain)** với góc quay Hero 3D cận cảnh, bảng màu đổi động theo thú bông, và kiến trúc mạng 2 lớp **Native WebRTC UDP + WSS Relay** — cho phép tạo phòng, gửi link mời và giao tranh mượt mà trên mọi đường truyền Wi-Fi hay 4G/5G mà không cần máy chủ backend riêng.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/lobby.png" alt="Phòng chờ trực tuyến Fluffy Brawl 3D" width="100%" />
      <sub><strong>Phòng Chờ Trực Tuyến</strong> — Mã phòng 4 ký tự, copy Link Mời 1 chạm, 4 thẻ đấu trường rực rỡ, chia phe và cấu hình Bot AI</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/arena.png" alt="Đấu trường Tàu Ngầm Đắm với Broadcast HUD" width="100%" />
      <sub><strong>Broadcast HUD &amp; Chiến Đấu 3D</strong> — Bảng điểm trực tiếp, thanh Máu HP / Thể lực / Choáng KO và vòng sóng xung kích 3D</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="Giao diện Responsive trên di động" width="280" />
  <br />
  <sub><strong>Tối ưu Responsive cho Di động</strong> — Camera Hero 3D tự căn giữa phía trên Play Hub, không tràn khung hình</sub>
</p>

---

## Điểm nổi bật

- **Giao diện AAA Party Game & Camera Hero 3D:** Ánh sáng 3 điểm kiểu Pixar, mặt biển ngọc lam lấp lánh, 6 chân dung linh vật vector nhiều màu sắc, bảng màu tự đổi động theo thú bông bạn chọn, cùng **Bục Vinh Quang 3 bậc + mưa pháo giấy** khi tổng kết trận.
- **Vật lý 3D chân thực & phản hồi sắc nét:** Mô phỏng active-ragdoll 60 Hz trên `cannon-es` với bước chân khớp tốc độ thực tế (`4.6 m/s`), bám sàn chắc không trơn trượt, vòng sóng xung kích 3D khi va chạm và tự động nhặt vũ khí/kẹo ngay khi chạm hitbox.
- **Chiến đấu có chiều sâu — Máu (HP), Choáng KO & Phản Kháng:** Hạ gục đối thủ bằng cách đánh cạn **`100 HP`** ngay trên sàn hoặc đánh choáng để khiêng ném xuống vực. Người bị kéo đi có thể bấm liên tục để **vùng thoát, phản đòn hất văng kẻ ôm** và nhận khiên miễn bị tóm lại trong `1.6 giây`.
- **Netcode 2 lớp độ trễ thấp (0ms Prediction + Native UDP P2P):** Kết nối tức thì qua **WSS MQTT Relay** (xuyên 100% Wi-Fi/4G/CGNAT/Firewall, tự hồi phục chỉ sau `250ms` khi rớt gói) và tự nâng cấp lên kênh **Native WebRTC UDP không thứ tự (`maxRetransmits: 0`, 30 Hz)** triệt tiêu hoàn toàn hiện tượng giật khựng TCP. Khách chơi có **0ms Client-Side Prediction** cho nhân vật của mình và nội suy 2-snapshot 60 FPS siêu mượt kể cả khi đủ **8 người chơi**.
- **Bot AI thông minh, vui vẻ & không OP:** 3 tính cách riêng (`Brawler`, `Trickster`, `Opportunist`) biết né van hơi nước, bom nổ, vỏ chuối và chướng ngại vật; biết phối hợp đội hình ở Đá Bóng / Cướp Kẹo, chủ động tản mục tiêu tránh hội đồng người thật và giữ nhịp phản xạ tự nhiên.
- **Điều khiển linh hoạt 2 kiểu:** Hỗ trợ song song **Chuột kiểu Liên Minh** (nhấp/giữ chuột phải để di chuyển, chuột trái đánh & ném về hướng con trỏ, lăn chuột zoom `0.48×–1.65×`) và **bàn phím `WASD`**.

---

## Đấu trường

Toàn bộ 4 bản đồ đều được mở rộng quy mô lớn để đủ không gian cho 5–8 người di chuyển, né đòn và tạo tình huống bất ngờ:

| Mã | Đấu trường | Chế độ | Kích thước | Thời lượng | Cơ chế & Hiểm họa đặc trưng |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `SÀN 01` | **Tàu Ngầm Đắm** | Sinh tồn độc lập | `36 × 18 m` | `110s` | Nước biển dâng dần từ giây 18; hai van hơi nước cảnh báo đỏ trước `2.3s` rồi phun hất tung. |
| `SÀN 02` | **Tảng Băng Nứt** | Sinh tồn độc lập | `~32 m` *(lục giác `R=3.9m`)* | `110s` | Mặt băng trơn có quán tính trượt; các ô băng vành ngoài rung đỏ `3.0s` rồi rơi dần xuống biển. |
| `SÀN 03` | **Cướp Kẹo Khổng Lồ** | Chia Team *(Đỏ vs Xanh)* | `44 × 26 m` | `135s` | Chạm để vác kẹo Gummy về kho đội mình (mục tiêu `85` điểm); có thể lẻn sang kho địch trộm lại. |
| `SÀN 04` | **Đá Bóng Thú Cưng** | Chia Team *(Đỏ vs Xanh)* | `46 × 28 m` | `135s` | Bóng vật lý 3D siêu nảy; đấm, húc Dropkick hoặc vung gậy bóng chày sút tung lưới đối phương (`5` bàn thắng). |

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/iceberg.png" alt="Đấu trường Tảng Băng Nứt" width="100%" />
      <sub><strong>SÀN 02 · Tảng Băng Nứt</strong> — Sàn lục giác trơn trượt tự nứt &amp; sụp dần</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/gummy-heist.png" alt="Đấu trường Cướp Kẹo Khổng Lồ" width="100%" />
      <sub><strong>SÀN 03 · Cướp Kẹo Khổng Lồ</strong> — Vác kẹo Gummy về kho &amp; cướp lại từ kho địch</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/beast-ball.png" alt="Đấu trường Đá Bóng Thú Cưng" width="100%" />
      <sub><strong>SÀN 04 · Đá Bóng Thú Cưng</strong> — Sân cỏ 3D `46×28m` siêu nảy &amp; đầy hỗn loạn</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/arena.png" alt="Đấu trường Tàu Ngầm Đắm" width="100%" />
      <sub><strong>SÀN 01 · Tàu Ngầm Đắm</strong> — Boong tàu `36×18m`, nước dâng &amp; van hơi nước</sub>
    </td>
  </tr>
</table>

> **Chế độ Khán Giả Phá Rối:** Trong chế độ *Sinh tồn độc lập*, người bị loại sẽ không phải ngồi chờ — bạn điều khiển tâm ngắm thả **Bom** và **Vỏ Chuối** từ trên trời xuống khuấy đảo những người còn trụ lại!

---

## Bộ sưu tập Thú bông & Vũ khí

### 6 Mẫu Thú Bông 3D *(Đổi màu giao diện động theo từng nhân vật)*

| Nhân vật | Sắc màu chủ đạo | Phong cách |
| :--- | :--- | :--- |
| **Nemo Corgi** | Cam Vàng · Kem | Mông tròn húc cực lực |
| **Mochi Mèo** | Kem Phấn · Hoa Anh Đào | Lanh lợi hay cà khịa |
| **Quack Vịt** | Nắng Vàng · Cam San Hô | Quạu nhẹ nhưng cực lầy |
| **Dino Mập** | Ngọc Bích · Bạc Hà | Chân ngắn tay vung mạnh |
| **Sharky Béo** | Đại Dương · Băng Xanh | Trùm bơi lội tàu ngầm |
| **Pao Gấu Trúc** | Trúc Xanh · Gấu Tuyết | Bụng bự lăn không cản nổi |

### 5 Vũ Khí & Đạo Cụ Chiến Thuật

| Vũ khí | Sát thương HP | Tích Choáng KO | Hiệu ứng đặc biệt |
| :--- | :---: | :---: | :--- |
| **Chảo Rán** | `22 HP` | `100%` | Đập choáng gục ngay lập tức để dễ khiêng ném. |
| **Gậy Bóng Chày** | `26 HP` | `62%` | Lực đánh bay cực đại, thích hợp kết liễu gần mép sân hoặc sút bóng. |
| **Bom Hẹn Giờ** | `24 – 42 HP` | `75 – 115%` | Ném cầu vồng nổ diện rộng `5.4m` sau `2.3s`. |
| **Súng Băng** | `10 HP` | — | Bắn tia băng đóng cứng đối thủ trong `3.5s`, đẩy nhẹ là trượt bay khỏi sàn. |
| **Vỏ Chuối** | `8 HP` | `100%` | Thả bẫy trượt phía sau; ai dẫm trúng sẽ ngã bật ngửa và choáng `1.9s`. |

---

## Cơ chế chiến đấu

- **Máu (`HP: 0–100`):** Mọi cú đấm (`14 HP`), cú húc Dropkick (`20 HP`), vũ khí và bẫy môi trường đều trừ máu trực tiếp. Khi `HP = 0`, nhân vật bị loại ngay tại chỗ (hoặc hồi sinh sau `3s` ở chế độ Chia Team).
- **Choáng (`KO`) & Kéo đối thủ:** Tích đủ `100%` thanh Choáng sẽ làm đối thủ ngất tạm thời (`3.0s`). **Chỉ khi đối thủ đang bị choáng**, bạn mới có thể áp sát bấm `E` / `K` (hoặc `Shift`) để nhấc bổng kéo đi và bấm `Chuột trái` để ném văng.
- **Phản kháng & Phản đòn:** Khi bị kéo đi, bấm liên tục `Space` hoặc `Chuột trái` (`+22%`/nhịp) kết hợp giữ `WASD` kéo ngược. Đạt `100%`, bạn lập tức **vùng thoát, đẩy ngã và gây `12 HP` + `40% KO` phản đòn lên kẻ ôm**, đồng thời miễn bị tóm lại trong `1.6s`.
- **Thể lực (`Stamina`):** Đấm, húc Dropkick và ôm người đều tiêu hao thể lực — dùng hợp lý để tránh rơi vào trạng thái kiệt sức.

---

## Điều khiển

| Hành động | Chuột (kiểu Liên Minh) | Bàn phím |
| :--- | :--- | :--- |
| **Di chuyển** | Nhấp hoặc giữ `Chuột phải` | `W` `A` `S` `D` / `Phím mũi tên` |
| **Đấm / Dùng vũ khí / Ném** | `Chuột trái` *(nhắm theo hướng trỏ chuột)* | `Q` hoặc `J` |
| **Lao húc Dropkick** | `Chuột giữa` | `Shift` hoặc `F` *(húc thẳng hướng đang nhìn)* |
| **Kéo đối thủ (khi đang choáng)** | — | `E` hoặc `K` *(hoặc `Shift` khi đứng sát)* |
| **Nhảy / Phản kháng vùng thoát** | `Chuột trái` *(bấm liên tục khi bị kéo)* | `Space` |
| **Phóng to / Thu nhỏ Camera** | `Lăn chuột` (`0.48× – 1.65×`) | — |
| **Nhặt vũ khí / Kẹo Gummy** | **Tự động nhặt** khi chạy chạm vào vật thể | **Tự động nhặt** khi chạy chạm vào vật thể |

---

## Kiến trúc kỹ thuật

```mermaid
flowchart LR
    H["Host Browser<br/>60 Hz cannon-es Physics + Smart Bot AI"] --> C["netCodec.ts<br/>Compact Tuple Pack (~5x nhỏ hơn)"]
    C --> T1["Layer 1: Native WebRTC UDP<br/>fastP2P.ts (ordered:false, 30Hz)"]
    C --> T2["Layer 2: WSS MQTT Relay<br/>HiveMQ + EMQX (Dual Failover)"]
    T1 --> G["Guest Browsers (tối đa 7 khách)<br/>0ms Local Prediction + 2-Snapshot Interpolation"]
    T2 --> G
    G -- "Compact 32-byte Input Tuples" --> T1
    G -- "Rapid Auto-Retry & Auto-Resync" --> T2
```

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, hệ thiết kế **Sunlit Toy-Porcelain AAA Party** ([DESIGN.md](DESIGN.md) · [PRODUCT.md](PRODUCT.md)).
- **3D & Âm thanh:** Three.js (Pixar 3-point lighting, sparkling GPU Ocean & Sky shaders, 3D shockwave rings, shared geometry pooling, auto-FPS protection) + Web Audio API synthesizer không cần file audio ngoài.
- **Vật lý:** `cannon-es` 3D rigid-body world với collision filter groups (`WORLD`, `PLAYER`, `PROP`, `CARRIED`) tách biệt hoàn toàn khi ôm/khiêng.

---

## Khởi chạy & Triển khai

### Chạy trên máy (Local Development)

Yêu cầu **Node.js 18+**:

```bash
git clone https://github.com/kiet-trann/fluffy-brawl-3d.git
cd fluffy-brawl-3d
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`. Để kiểm tra bản production build:

```bash
npm run build
npm run preview
```

### Triển khai miễn phí lên Vercel

Dự án không cần bất kỳ biến môi trường hay backend server nào:

1. Đẩy mã nguồn lên GitHub (file `vercel.json` và `.vercelignore` đã được cấu hình sẵn).
2. Đăng nhập [Vercel](https://vercel.com) → **Add New Project** → chọn repository `fluffy-brawl-3d`.
3. Bấm **Deploy** — xong! Gửi đường dẫn Vercel cho cả phòng, 1 người bấm **Tạo Phòng Online** → bấm **Link Mời** gửi bạn bè vào chiến ngay.

<details>
<summary><strong>Cấu trúc thư mục dự án</strong></summary>

```text
fluffy-brawl-3d/
├── docs/screenshots/       # Ảnh chụp chính thức (Home, Lobby, 4 Arenas, Mobile)
├── src/
│   ├── components/
│   │   ├── AnimalIcons.tsx # 6 chân dung linh vật màu sắc & bảng màu động theo nhân vật
│   │   ├── GameHUD.tsx     # Broadcast HUD (HP/Stamina/KO, Phản kháng, Bục 3 bậc + Pháo giấy)
│   │   └── LobbyScreen.tsx # Sảnh Hero 3D, Thanh chọn 6 thú bông, Play Hub & Phòng chờ
│   ├── game/
│   │   ├── animalMesh.ts   # Mô hình 3D 6 thú bông, 5 vũ khí & thanh HP/Stamina 3D
│   │   ├── botAI.ts        # Trí tuệ Bot AI đa tính cách, né bẫy & chiến thuật đội
│   │   ├── engine.ts       # Lõi vật lý cannon-es 60Hz, HP, Choáng KO & Phản kháng
│   │   ├── fastP2P.ts      # Native WebRTC UDP (fast unreliable + ctrl ordered channels)
│   │   ├── mqttRelay.ts    # Client MQTT v3.1.1 over WSS (0 dependency, failover)
│   │   ├── netCodec.ts     # Bộ nén gói tin MatchSnapshot giảm ~5x băng thông
│   │   ├── network.ts      # Kiến trúc mạng 2 lớp (WSS Relay + Native UDP P2P)
│   │   ├── renderer.ts     # Three.js renderer, Hero Camera, 0ms Prediction & 60 FPS Interp
│   │   ├── sound.ts        # Bộ tổng hợp hiệu ứng âm thanh Web Audio API
│   │   ├── textures.ts     # Shader đại dương lấp lánh / bầu trời & procedural textures
│   │   └── types.ts        # Định nghĩa kiểu dữ liệu dùng chung
│   ├── App.tsx             # Vòng lặp chính, điều khiển Chuột/WASD & đồng bộ mạng
│   └── index.css           # Design tokens hệ Sunlit Toy-Porcelain AAA Party
├── DESIGN.md               # Tài liệu hệ thống thiết kế trực quan
├── PRODUCT.md              # Bản sắc & định hướng sản phẩm
└── vercel.json             # Cấu hình SPA rewrite & build cho Vercel
```

</details>

---

## Tác giả & Bản quyền

| Thông tin | Chi tiết |
| :--- | :--- |
| **Tác giả / Chủ sở hữu** | **Kiet Tran** ([@kiet-trann](https://github.com/kiet-trann)) |
| **Liên hệ** | [kiettuantranle@gmail.com](mailto:kiettuantranle@gmail.com) |
| **Live Demo** | [https://fluffy-brawl-3d.vercel.app/](https://fluffy-brawl-3d.vercel.app/) |
| **Repository** | [https://github.com/kiet-trann/fluffy-brawl-3d](https://github.com/kiet-trann/fluffy-brawl-3d) |

> **Copyright © 2026 Kiet Tran ([@kiet-trann](https://github.com/kiet-trann)). All Rights Reserved.**  
> Toàn bộ mã nguồn, ý tưởng triển khai và tài nguyên trong dự án **Fluffy Brawl 3D** thuộc quyền sở hữu của tác giả. Không sao chép, phân phối lại hoặc sử dụng cho mục đích thương mại khi chưa có sự đồng ý bằng văn bản của tác giả.

---

<div align="center">
  <sub><strong>© 2026 Kiet Tran (@kiet-trann)</strong> · <strong>FLUFFY BRAWL 3D</strong> · Designed with the <em>Sunlit Toy-Porcelain AAA Party</em> visual system.</sub>
</div>
