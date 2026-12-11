<div align="center">

# FLUFFY BRAWL 3D

**Đấu trường vật lý thú bông 3D nhiều người chơi ngay trên trình duyệt.**  
*Không cần tải game · Không cần tạo tài khoản · Mở link là chiến cùng cả phòng trong 2 giây.*

<h3>
  <a href="https://fluffy-brawl-3d.vercel.app/">▶ CHƠI NGAY TRỰC TUYẾN — fluffy-brawl-3d.vercel.app</a>
</h3>

<p>
  <a href="https://fluffy-brawl-3d.vercel.app/"><img src="https://img.shields.io/badge/Play_Live-fluffy--brawl--3d.vercel.app-B13A2E?style=flat-square&labelColor=0D0D0D" alt="Play Live on Vercel" /></a>
  <img src="https://img.shields.io/badge/Players-2--8_Online-D07A3A?style=flat-square&labelColor=0D0D0D" alt="2-8 Players Online" />
  <img src="https://img.shields.io/badge/Engine-Three.js_+_cannon--es-56734D?style=flat-square&labelColor=0D0D0D" alt="Three.js + cannon-es" />
  <img src="https://img.shields.io/badge/Transport-WebRTC_P2P_+_WSS_Relay-4A6B8A?style=flat-square&labelColor=0D0D0D" alt="Dual-Layer Transport" />
  <img src="https://img.shields.io/badge/Stack-React_19_+_TypeScript_+_Vite_8-0D0D0D?style=flat-square&labelColor=D07A3A" alt="React 19 + TypeScript + Vite 8" />
  <a href="https://github.com/kiet-trann"><img src="https://img.shields.io/badge/Author-Kiet_Tran_%28@kiet--trann%29-0D0D0D?style=flat-square&labelColor=F6F6F6" alt="Author Kiet Tran" /></a>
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

<img src="docs/screenshots/arena.png" alt="Fluffy Brawl 3D — Đấu trường Tàu Ngầm Đắm 36x18m" width="100%" />

</div>

---

## Giới thiệu

**Fluffy Brawl 3D** là tựa game party brawler 3D trên nền web lấy cảm hứng từ *Party Animals*, được thiết kế dành riêng cho nhóm bạn 2–8 người chơi chung trên Laptop/PC. Game kết hợp mô phỏng vật lý thân cứng 3D (`cannon-es`), phong cách giao diện hộp sưu tầm **Plushie Box Archive** và kiến trúc mạng 2 lớp tự động vượt tường lửa — cho phép bạn tạo phòng, gửi link mời và bắt đầu giao tranh mượt mà trên mọi đường truyền Wi-Fi hay 4G/5G mà không cần máy chủ backend riêng.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/home.png" alt="Màn hình chính Plushie Box Archive" width="100%" />
      <sub><strong>Kệ Thú Bông (Plushie Box Archive)</strong> — Chạy thử trực tiếp trên sân 3D ngay khi chọn nhân vật và chờ bạn bè</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/lobby.png" alt="Phòng chờ trực tuyến" width="100%" />
      <sub><strong>Phòng Chờ Trực Tuyến</strong> — Mã phòng 4 ký tự, copy Link Mời 1 chạm, chọn 4 đấu trường, chia phe và cấu hình Bot AI</sub>
    </td>
  </tr>
</table>

---

## Điểm nổi bật

- **Vật lý 3D chân thực & phản hồi sắc nét:** Mô phỏng active-ragdoll 60 Hz trên `cannon-es` với bước chân khớp tốc độ thực tế (`4.6 m/s`), bám sàn chắc không trơn trượt và tự động nhặt vũ khí/kẹo ngay khi chạm hitbox.
- **Chiến đấu có chiều sâu — Máu (HP), Choáng KO & Phản Kháng:** Hạ gục đối thủ bằng cách đánh cạn **`100 HP`** ngay trên sàn hoặc đánh choáng để khiêng ném xuống vực. Người bị kéo đi có thể bấm liên tục để **vùng thoát, phản đòn hất văng kẻ ôm** và nhận khiên miễn bị tóm lại trong `1.6 giây`.
- **Kết nối Online 2 lớp chống lag & xuyên mọi mạng:** Đua song song **WSS Relay** (qua TLS, xuyên 100% Wi-Fi/4G/CGNAT/Firewall) và **WebRTC P2P kèm TURN** (tự nâng cấp độ trễ thấp trên LAN). Tích hợp nén gói tin giảm **~5× băng thông**, bảo vệ chống nghẽn hàng đợi, số thứ tự chống giật lùi và nội suy vận tốc 60 FPS mượt mà kể cả khi đủ **8 người chơi**.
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

### 6 Mẫu Thú Bông 3D

| Mã mẫu | Nhân vật | Phối màu | Phong cách |
| :---: | :--- | :--- | :--- |
| `MẪU 01` | **Nemo Corgi** | Cam / Kem | Mông tròn húc cực lực |
| `MẪU 02` | **Mochi Mèo** | Kem / Hồng Phấn | Lanh lợi hay cà khịa |
| `MẪU 03` | **Quack Vịt** | Vàng / Đất Nung | Quạu nhẹ nhưng cực lầy |
| `MẪU 04` | **Dino Mập** | Xanh Rừng / Bạc Hà | Chân ngắn tay vung mạnh |
| `MẪU 05` | **Sharky Béo** | Xanh Thép / Đại Dương | Trùm bơi lội tàu ngầm |
| `MẪU 06` | **Pao Gấu Trúc** | Trắng Giấy / Mực Đen | Bụng bự lăn không cản nổi |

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
    C --> T1["Layer 1: WebRTC P2P<br/>PeerJS + STUN / OpenRelay TURN"]
    C --> T2["Layer 2: WSS MQTT Relay<br/>HiveMQ + EMQX (Dual Failover)"]
    T1 --> G["Guest Browsers (tối đa 7 khách)<br/>Seq Guard + 60 FPS Dead-Reckoning Three.js"]
    T2 --> G
    G -- "Smart Input Delta (0ms action edge)" --> T1
    G -- "Backpressure & Auto-Resync" --> T2
```

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, hệ thiết kế **Plushie Box Archive** ([DESIGN.md](DESIGN.md) · [PRODUCT.md](PRODUCT.md)).
- **3D & Âm thanh:** Three.js (GPU Ocean & Sky shaders, procedural plush bump textures, shared geometry pooling, auto-FPS protection) + Web Audio API synthesizer không cần file audio ngoài.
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
├── docs/screenshots/       # Ảnh chụp màn hình chính thức (Home, Lobby, Arena)
├── public/textures/        # Texture raster liền mạch (kraft-board.png, tissue-paper.png)
├── src/
│   ├── components/
│   │   ├── AnimalIcons.tsx # Bộ silhouette 1 nét thú bông & vũ khí
│   │   ├── GameHUD.tsx     # HUD trận đấu (HP/Stamina/KO, Phản kháng, Bục vinh quang)
│   │   └── LobbyScreen.tsx # Giao diện Kệ Thú Bông & Phòng chờ Online
│   ├── game/
│   │   ├── animalMesh.ts   # Mô hình 3D 6 thú bông, 5 vũ khí & thanh HP/Stamina 3D
│   │   ├── botAI.ts        # Trí tuệ Bot AI đa tính cách, né bẫy & chiến thuật đội
│   │   ├── engine.ts       # Lõi vật lý cannon-es 60Hz, HP, Choáng KO & Phản kháng
│   │   ├── mqttRelay.ts    # Client MQTT v3.1.1 over WSS (0 dependency)
│   │   ├── netCodec.ts     # Bộ nén gói tin MatchSnapshot giảm ~5x băng thông
│   │   ├── network.ts      # Kiến trúc mạng 2 lớp (WSS Relay + WebRTC P2P/TURN)
│   │   ├── renderer.ts     # Three.js renderer + nội suy 60 FPS & camera zoom
│   │   ├── sound.ts        # Bộ tổng hợp hiệu ứng âm thanh Web Audio API
│   │   ├── textures.ts     # Shader đại dương/bầu trời & procedural textures
│   │   └── types.ts        # Định nghĩa kiểu dữ liệu dùng chung
│   ├── App.tsx             # Vòng lặp chính, điều khiển Chuột/WASD & đồng bộ mạng
│   └── index.css           # Design tokens hệ Plushie Box Archive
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
  <sub><strong>© 2026 Kiet Tran (@kiet-trann)</strong> · <strong>FLUFFY BRAWL 3D</strong> · Designed with the <em>Plushie Box Archive</em> visual system.</sub>
</div>
