# Privacy Policy for CollectPlus

**Last updated:** December 16, 2026

CollectPlus ("the Extension") is an open-source, local-first Chrome browser extension for offline web clipping and media archiving. Your privacy is fundamental to our design: **CollectPlus operates with zero developer backend servers, no analytics, no tracking, and no advertisements.**

---

## 1. Data We Access and How It Is Used

CollectPlus only processes data strictly required to provide its single purpose—saving and organizing web content that you explicitly choose to archive:

- **Website Content (Text, Images, Videos, Metadata, and Optional Comments)**  
  When you actively trigger a capture (via the extension popup, the `Alt+S` shortcut, the on-page capture button, or favorite-sync on supported sites), the Extension extracts the content of that page so you can view, search, and manage it offline.
  - By default, all archived files and metadata are stored **strictly locally** on your device (in browser IndexedDB / OPFS and your chosen local `CollectVault` directory via the File System Access API).
  - If you voluntarily enable cloud sync, archived content is uploaded **directly from your browser** to your own personal **Google Drive** or **S3-compatible storage bucket**.

- **Personally Identifiable Information (Google Account Email — Optional)**  
  Only if you voluntarily connect **Google Drive** in Settings, CollectPlus uses Chrome's `chrome.identity` OAuth 2.0 API with two minimal scopes:
  - `https://www.googleapis.com/auth/drive.file` — access only the files and folders created by CollectPlus in your Google Drive.
  - `https://www.googleapis.com/auth/userinfo.email` — read your Google account email address solely to display which account is connected in the Extension's Settings UI.
  
  Short-lived OAuth access tokens are stored only in memory and `chrome.storage.session` and are never written to local disk or transmitted to any developer server.

- **Optional S3-Compatible Storage Configuration**  
  If you voluntarily configure your own S3-compatible object storage (such as AWS S3, Cloudflare R2, or MinIO), your endpoint, bucket name, and access credentials are stored locally in your browser and used solely to sign direct requests between your browser and your configured storage endpoint.

- **Data We Do NOT Collect**  
  CollectPlus does **not** collect or transmit browsing history, health information, financial or payment data, personal communications, geolocation, or user activity logs (such as clickstreams, scroll behavior, or keystrokes).

---

## 2. Extension Permissions

- `storage` / `unlimitedStorage`: Store user preferences, local full-text search indexes, and staged offline media files locally.
- `offscreen`: Run client-side media streaming, audio/video muxing, and local WebP thumbnail generation inside an Offscreen Document.
- `declarativeNetRequestWithHostAccess`: Apply session-only request header rules strictly scoped to extension-initiated requests (`initiatorDomains` limited to the Extension's own ID) to attach non-sensitive `Referer`/`Origin` headers for offline media downloads and temporary `Authorization` headers when streaming your own synced files from Google Drive. Normal browsing traffic is never modified.
- `scripting`: Inject a lightweight extraction script into the active tab only on demand when you trigger a capture on a webpage.
- `identity`: Authenticate your personal Google Drive account via OAuth 2.0 when you opt in to Google Drive sync.
- Host permissions (`https://*/*`, `http://*/*`): Allow on-demand archiving of webpages you choose to save and cross-origin fetching of media assets from third-party CDNs for offline storage.

---

## 3. Data Sharing and Third Parties

- CollectPlus has **no developer backend server**. We never receive, store, sell, rent, or share your data with any third party.
- Data leaves your device **only** when you explicitly connect a personal storage provider (Google Drive or your own S3-compatible bucket), and is sent directly from your browser to that provider under your own account.

---

## 4. Google API Services User Data Policy (Limited Use)

CollectPlus's use and transfer to any other app of information received from Google APIs will adhere to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

---

## 5. Data Retention and Deletion

You have full control over all your data at all times:
- **Browser data:** Clear cache or delete items directly in CollectPlus Settings, or uninstall the Extension to remove all browser-stored data.
- **Local files:** Delete your local `CollectVault` folder from your computer at any time.
- **Google Drive:** Disconnect Google Drive in CollectPlus Settings, delete the synced folder in your Google Drive, and/or revoke access at [Google Account Permissions](https://myaccount.google.com/permissions).
- **S3 storage:** Clear your S3 configuration in Settings and remove objects from your bucket directly.

---

## 6. Changes to This Privacy Policy

We may update this Privacy Policy as features evolve. Any updates will be published on this page with an updated "Last updated" date.

---

## 7. Contact

If you have any questions or requests regarding this Privacy Policy, please contact:

- **Email:** jediknight7071@gmail.com
- **Repository:** https://github.com/HomerDoh/CollectPlus

---

# CollectPlus 隐私政策（简体中文）

**最后更新日期：** 2026 年 12 月 16 日

CollectPlus 是一款开源、本地优先的 Chrome 网页与媒体离线收藏管理扩展。**本扩展不设任何开发者后端服务器，无数据分析埋点，无行为追踪，无广告。**

1. **数据访问与使用范围**
   - **网站内容**：仅在您主动触发收藏（点击弹窗、按 `Alt+S` 快捷键、点击悬浮按钮或在支持站点启用收藏同步）时，提取当前页面的正文、图片、视频、元数据及可选评论用于离线归档。默认全部保存在您的本机浏览器及本地 `CollectVault` 目录中；仅当您主动启用云同步时，才会由浏览器直连上传至您自己的 Google Drive 或 S3 兼容存储桶。
   - **个人身份信息（仅可选 Google Drive 同步）**：仅当您在设置页主动连接 Google Drive 时，扩展会通过 `chrome.identity` 申请 `drive.file`（仅限本扩展创建的文件）与 `userinfo.email`（仅用于在设置界面显示当前登录邮箱）权限；短期访问令牌仅存于内存与 `chrome.storage.session`，绝不写入硬盘或发送至开发者服务器。
   - **可选 S3 兼容存储配置**：如您自行配置 S3 兼容存储，相关凭据仅保存在本机浏览器，仅用于浏览器直连您指定的存储桶。
   - **不收集的数据**：本扩展不收集浏览历史、健康信息、财务/付款信息、个人通讯、地理位置或点击/滚屏/击键等用户活动记录。
2. **数据共享与第三方**：开发者不收集、不存储、不出售也不向任何第三方传输您的任何数据。
3. **Google API 合规声明**：CollectPlus 对从 Google API 获取的信息的使用与传输严格遵守 [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy)（含 Limited Use 有限使用要求）。
4. **数据留存与删除**：您可随时在扩展内删除收藏与缓存、卸载扩展、删除本地 `CollectVault` 文件夹，或在 [Google 账号权限管理](https://myaccount.google.com/permissions) 中撤销授权。
5. **联系方式**：如有任何隐私相关疑问，请联系 `jediknight7071@gmail.com`。
