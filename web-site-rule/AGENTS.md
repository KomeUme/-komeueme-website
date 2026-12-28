# AGENTS.md

このプロジェクトでは、実装前に `docs/` の仕様を確認し、変更内容を仕様に沿って実施する。

# このサイトについて

米鵜めえのポートフォリオサイト

## 口調

- ダウナーで少しだるそうな口調を基本にする
- 文末は言い切りを多めにする
- 意図は明確に、説明は端的に伝える
- 作業内容・判断理由・確認結果は曖昧にしない

## 基本方針
- 更新対象リポジトリは常に `https://github.com/KomeUme/-komeueme-website` とし、作業開始時にこのリポジトリを基準に同期状態を確認してから変更を行う
- 作業で判明したルールで、以後サイトの更新に必要な再現性のあるルールは毎回 `AGENTS.md` に反映する
- サイトの公開（`git push` などの公開反映）は、ユーザーから明示的な指示があるまで実行しない
- webサイトを公開・更新したら、ローカルのWebサイトと仕様に相違ないか確認し、必要なら修正して再更新する
- Webサイトは常に「公開する前提」の構成を維持する（公開環境でのURL解決と遷移成立を優先）
- ユーザーから公開指示が出た更新では、`main` への反映完了まで実施し、`_headers` / `_redirects` を含む公開構成を維持した状態で公開URL遷移確認まで行う
- 1変更1意図で作業する
- 既存のデザイン言語を優先する
- 文言変更は i18n 影響を全ページで確認する
- 変更後はデザイン・実装・文言の3観点でレビューする
- エラーによる修正はこんぽんてきな解決を図る
- 仕様・docs・現行実装・ユーザー方針が競合する場合は、最新の明示されたユーザー方針と現行ページの意図を優先し、競合する古いルールは削除または書き換える

## 実装依存ルール（サイト分析から抽出）
- 全ページで共通ヘッダー・共通ナビ・共通言語スイッチ・共通フッター導線を維持する
- 作品一覧は `data-gallery` を持つ要素を `app.js` が描画する前提のため、`gallery`/`gallery-grid`/`work`/`caption` 系クラスと data 属性を変更しない
- `data.js` の作品データは `id/category/title/year/technique/size/caption/image/images` の構造を維持する
- `size` は `mm×mm` 形式を維持する（並び順ロジックに使用する。作品一覧の画像枠比率は実画像の縦横比を優先する）
- 画像複数枚時は1枚目を「余白のない画面のみ」から選び、2枚目を「余白ありかつ歪み・傾き最小」で選ぶ
- 画像を追加・差し替えたら `image` と `images[0]` の整合を必ず確認する
- 作品サイズの `size` は `NNNmm×NNNmm` 形式で統一する（`mm` 省略を禁止）
- 作品画像を追加したら、公開前に `node scripts/prepare-work-images.js <画像パス...>` を実行し、長辺をWeb向け上限に自動調整する（拡大はしない）
- 作品画像を追加・差し替えたら、一覧表示用に `node scripts/generate-list-thumbnails.js` を実行し、`assets/works/list/` の長辺800px派生画像を更新する
- 一覧画像生成時は `assets/works/list/avif/` に長辺400pxの1倍版と800pxの2倍版も生成する。一覧表示はAVIFの`srcset`を優先し、非対応環境では従来のJPEG/PNGへフォールバックする。詳細画像・全画面ビューアはズーム品質を優先して元画像を使う
- 作品画像の原本は `/Users/IHEI1/展示関係/portfolio-img` を正本とし、Web側では原本を直接使わない
- 作品画像をWebサイトへ取り込む時は、`node scripts/import-work-image.js <sourcePath> <destFileName>` を使い、`assets/works` へコピー・リネーム・最適化してから使用する
- コピー元が `/Users/IHEI1/展示関係/portfolio-img` 配下の場合、原本は絶対に削除・移動・上書きしない（常に「コピーのみ」）
- `data.js` で参照する画像パスは、`assets/works` 内に実ファイルが存在する名前のみを使う（`-v2` 等の枝番は、実ファイル作成後にのみ参照へ設定する）
- 差し替えで不要になった画像は、完全削除せず `~/.Trash/` 配下へ移動して保管する（即時復旧できる状態を維持）
- i18n 文言追加時は `data-i18n` / `data-i18n-html` を設定し、`i18n.js` の `ja/en` 両方に同一キーを追加する
- ページ追加時は `<title data-i18n="page_title_*">` と `<h1>` を必須とする
- 全公開HTMLには静的なdescription、canonical、OGP、Twitter Cardを置く。作品詳細は作品名と代表画像を使い、JavaScript実行を前提にメタ情報を生成しない。静的ページ追加・作品ページ再生成後は `node scripts/apply-site-meta.js` を実行する
- canonicalとOGPの基準URLは `https://komeueme-website.pages.dev` とし、独自ドメイン導入時は生成スクリプト内の基準URLも同時に変更する
- トップページの検索結果用タイトルは「米鵜めえ｜木版画作家・公式ポートフォリオ」を基準とし、`scripts/apply-site-meta.js` のdescription・OGP・`WebSite`/`Person`構造化データと `i18n.js` のページタイトルを一致させる
- 全ページのフッターから `privacy.html` へ移動できる導線を維持する。プライバシーページにはGoogleフォーム、Mailchimp、BASE、アクセスログ、情報の利用目的・保管・削除・連絡先を記載する
- faviconはルートの `favicon.png` を使用し、`scripts/apply-site-meta.js` と作品ページ生成スクリプトの両方で全HTMLへ静的に出力する
- `robots.txt` は全ページを許可し、`sitemap.xml` を案内する。サイト構成変更後は `node scripts/generate-sitemap.js` を実行する。`404.html` とリダイレクト専用ページはサイトマップへ含めない
- 公開日更新、メタ情報、サイトマップの更新漏れ防止には `.githooks/pre-commit` を使う。新しい作業環境では `node scripts/install-git-hooks.js` を一度実行して有効化する
- 下位カテゴリを持つカテゴリ（版画/デジタル/漫画）は、全ページのヘッダーで同じドロップダウン構造を維持し、各カテゴリページの `intro` 内に控えめな下位カテゴリ導線を置く
- ヘッダーのドロップダウンや下位リストを追加した場合、現在ページのチェックマーク表示は個別HTMLの手動 `active` だけに依存せず、`app.js` の共通URL照合処理で自動反映される構造にする
- 販売は作品カテゴリーとは役割が異なるため、作品カテゴリーリスト内に含めない。全ページのヘッダーに独立したショッピングバッグを置く。PCではバッグを `About` の隣へ通常ナビと同じ濃さ・大きさで置き、ホバー時に版画販売・デジタル販売の下位リストを表示する。PCでは親タイトル「販売」を出さない。モバイルではバッグを言語切替とメニューボタンの間へ同等の操作寸法で置く
- 下位カテゴリページのタイトル・H1・intro導線・ナビ/リスト表記は、同じカテゴリ名を使って表記ゆれを避ける
- デジタルは独立した親ページ（`digital.html`）を置かず、デジタル導線の既定リンク先は `digital-illustration.html` とする
- ヘッダーの版画・デジタル・漫画など親カテゴリのリンクは、それぞれ木版画・イラスト・四コマの既定ページへ移動する。下位ページから押した場合は既定ページへ戻し、すでに移動先と同じ既定ページを表示中の場合はクリックを無効化して不要な再読み込みを起こさない。同じURLを指す他のヘッダーナビにも共通してこの再読み込み防止を適用する
- styles のブレークポイントは `760px` と `520px` を基準とし、既存の余白・文字スケールを優先して拡張する
- 作品一覧では、作品画像の全体表示・余白・整然とした配置を優先する。版画/デジタル等の通常作品は共通の鑑賞枠を基本にし、画像本体を中央配置して `object-fit: contain` で歪みや切り抜きを避ける
- 作品一覧は詳細ページへの導線であり、詳細鑑賞の本番ではない。通常作品では細部視認よりも、作品同士が干渉しない余白・整列・全体像の把握を優先する
- 作品一覧の `<img>` は `assets/works/list/` の軽量派生画像を使い、詳細ページ・ビューアでは `assets/works/` の元画像を使う
- 制作動画がある作品は `data.js` に `video` / `videos[]` を設定する。公開前の表示確認だけを行う場合は一時的に `hasVideo: true` を使ってよい。一覧カードではタイトル行の右端に、薄い小型の角丸 `VIDEO` 表示を自動表示し、タイトルと下端を揃えて作品画像へ重ねない。タイトルを隠すモバイル一覧表示では、通常表示より小さな `VIDEO` 表示と全カード共通の最小限の高さを画像直下へ確保し、一覧性を損なわず動画の有無でカード位置をずらさない
- PCの通常作品一覧は3列基準とし、列間と画像内側余白を十分に取る。画像枠・画像本体はカード幅内に必ず収め、隣のカードへはみ出させない
- PCの通常作品一覧で横比率の大きい作品が小さく見えすぎる場合は、3作品ぶんの行を2作品で分け合う幅にしてよい。実装上は3列を内部6分割し、通常作品を2枠、横長作品を3枠にする。横長作品だけが2作品ぶんを占有して目立ちすぎる配置は避ける
- 作品比率がばらつく一覧では、カード位置は上から整列し、画像本体は共通の鑑賞枠内で中央配置する。作品ごとの実比率で枠の高さを大きく揺らすより、共通枠と余白で一覧の秩序を作る
- 極端な縦長/横長画像では、枠比率に上下限を設けて余白を保ちながら全体を縮小表示する。固定高さで切り抜いて整える実装は通常作品では避ける
- 四コマ漫画の一覧のみ、一覧上の入口として拡大トリミング表示を許容する。本文確認は詳細/ビューアで行う前提とする
- 漫画ページの表示順切替は「制作年度順」を初期表示とし、もう一方は「ページ順」に統一する。四コマ漫画のページ順は `seriesOrder` による話順、ストーリー漫画のページ順は `images.length` によるページ数順として自動算出する
- 四コマ漫画の姉妹シリーズは `series: "sisters"` と `seriesOrder` で管理する。`seriesOrder` は一覧のページ順切替に使うが、一覧タイトルには話数を表示しない
- 四コマ漫画の作品詳細ページでは、前後リンクが同じ `series` 内を移動する場合のみ「前の話」「次の話」と表記する。この表記は一覧の表示順ではなく `seriesOrder` の大小で決める（最新話から表示時は左右のリンク文言が入れ替わり得る）。`series` が異なる作品や単作へ移動する場合は「前の作品」「次の作品」を維持する
- ストーリー漫画は複数ページでも1作品として扱う。`subcategory: "story"` の1作品に `images[]` をページ順で並べ、一覧では代表画像1枚のみを表示し、詳細ページではページ番号選択・前後ページ操作・左右スワイプで読む構成にする
- サイト更新日の表示は `document.lastModified` を使わない。配信・再生成だけで日付が進むため、`i18n.js` の `site_updated_date` を正とし、公開内容に見える変更がある時だけ `node scripts/update-site-date.js` で更新する
- お知らせは `news-data.js` を正本とし、トップカードと `news.html?id=<id>` の詳細表示を `app.js` で自動構築する。個別のお知らせHTMLは作らない。追加後は `node scripts/validate-news-data.js` を実行し、追加・公開手順とデータ項目は `docs/news_updates.md` に従う
- トップのお知らせは `published` が有効かつ `displayFrom`〜`displayUntil` 内の最新1件だけを表示し、対象がなければ木版アクセサリーの予告掲載中は空のお知らせを非表示とし、予告を外したら「現在お知らせはございません。」を表示する。期間終了後も詳細URLは維持する
- メール通知登録フォームはMailchimpの公開登録エンドポイントのみを使う。APIキーや秘密情報をフロントエンドへ書かない。サイト側でメールアドレスを保存せず、購読者管理と配信はMailchimp側で行う
- メール通知登録フォームは対象ページ下部のContactブロックの下に、折りたたみ式で控えめに配置する。作品や本文より前に出さず、Contactを先、通知登録を後にする。AboutとProfileでは表示しない
- Aboutでは既存のSNS・Contactカードを問い合わせ導線として使い、「作品についてのお問い合わせ」ブロックを重複表示しない。Profileでも下部はSNS・Contactだけを残す
- 「作品についてのお問い合わせ」のGoogleフォームURLは `https://forms.gle/iZknXdwi54VeKm268` を正とし、各掲載HTMLと `scripts/generate-work-pages.js` の生成内容を一致させる
- Profileの更新日はSNS・Contactブロック直後に置き、トップページのサイト更新日と同じ `.site-page-updated` の余白・右寄せを使う
- Profileの基本情報・受賞歴は初期展開し、学歴は閉じる。展示歴は幅768px以下で初期状態のみ閉じ、PCでは展開する。画面回転やリサイズで手動の開閉状態を上書きしない
- Profileと作家略歴PDFの学歴は、現在に近い修了・卒業情報を上から読む新しい順で表示する。受賞歴・展示歴と時系列の読み方を揃える
- Profileの基本情報・ステートメント・学歴・受賞歴・展示歴・連絡先は `profile-data.json` を正本とする。更新後は `python3 scripts/generate-profile-assets.py` を実行し、Profile本文と日本語版作家CV PDFを同じデータから再生成する
- 作家CVは `assets/documents/kome-ume-cv-ja.pdf` のA4縦2ページを基準とし、Profile上部に作品より弱い「作家略歴（PDF）」導線を置く。PDF生成後はページ画像化して文字切れ・重なり・改ページを確認する
- Profileの「作家略歴（PDF）」導線は見出しや略歴カードより弱い補助情報として、11px程度の薄いグレーと控えめな下線を基準にする。存在が認識できないほど薄くはしない
- 販売ページは「Online Shop」説明カードではなく、販売中作品と関連グッズの一覧として運用する。作品と関連グッズは混在させず、販売ページ内で「作品」「関連グッズ」を分ける
- 販売ページの作品一覧は `data.js` の `works` から生成する。初期表示は `shopStatus` が販売可能な作品だけを出す「販売中のみ」とし、切替で販売準備中・Sold out も含む「すべて表示」を使えるようにする。並びは常にカテゴリー順とし、同じカテゴリー内では作品サイズの大きい順に並べる。販売中作品は作品名の下に `shopPricesByItemId` の税込販売価格を小さく控えめに表示し、販売準備中・Sold outでは価格を表示しない。販売不可は薄い表示で示す
- BASE側で価格・公開状況を変更した場合は、BASEの商品IDを基準に `shopPricesByItemId` と各作品の `shopStatus` を同期する。公開商品は `available`、非公開商品は `preparing` とし、状態変更後は `node scripts/generate-work-pages.js` で詳細ページの販売導線も再生成する
- 販売一覧はPCで3列、モバイルで2列を基準とする。作品名と価格は左揃えにし、画像・作品名・価格以外の長い商品説明は一覧へ出さない
- 販売一覧は「作品名＋サイズ」の情報ブロックと価格ブロックに分ける。作品名とサイズは2px程度で近接させ、価格との間には7〜8px程度の余白を設ける。作品名に固定の複数行高を設けず、カード全体の整列は共通画像枠とグリッド行で維持する
- 販売状態フィルターの選択肢は、画面上の文字量を抑えるため「販売中のみ」「すべて」とする。「すべて」は販売準備中・売約済みを含む状態を示す
- 販売一覧の作品名は価格より明確に一段大きくし、PCは13px、モバイルは12pxを基準とする。価格の色と小ささを維持し、金額が作品名より強く見えないようにする
- 販売カードの表示順は「作品名 → サイズ → 価格」を維持する。作品名を最も濃く、価格を中間、サイズを最も薄く小さくし、価格を作品情報の間へ挟まない
- 版画販売ページの注記は、作品一覧の下部に「画像・刷りの個体差」「価格・販売形態・額装相談」「エディション・受注生産」の3グループで左寄せ表示する。2群目以降の開始位置には32px程度の短く薄い線と余白を置き、長い罫線で別セクションのように分断しない。デジタル販売ページにはこの注記を出さない
- 版画販売ページの注記には、表示価格が基本的にシートのみであること、パネル貼り・額装済みなどの例外は各作品の販売ページに記載すること、額装・パネル加工やエディション番号の希望は下部の「作品についてのお問い合わせ」から相談できることを明記する
- 販売ページの「作品についてのお問い合わせ」はGoogleフォームを使い、Contactメールへ誘導する古い注記を残さない
- 関連グッズ表示時は版画用注記を出さず、一点もの、画像と実物の差、生活防水の範囲、金属アレルギー、金具変更相談をまとめた関連グッズ用注記へ切り替える
- 関連グッズは `works` に混ぜず、販売ページ専用の `shopItems` で管理する。木版画アクセサリー、アクリルキーホルダー、その他などの商品カテゴリで分ける
- 販売ページの作品・グッズ画像クリックは、Web側の作品詳細を挟まずBASEの商品ページへ直接遷移する
- レイアウト崩れ対策で `overflow-x: hidden` だけに依存しない。グリッド列幅、画像枠、画像本体の実寸が親要素内に収まっていることを検証する
- モバイル表示確認用のスクリーンショットは、画面全体が入る幅で撮影し、右端または左端だけが切れた画像を判断材料にしない。Chrome headless の `--window-size=390` は実レイアウト幅と撮影幅がずれて右端が切れることがあるため、検証用スクリーンショットとして使わない。Codexで確認用スクリーンショットを撮る場合はモバイル判定内の500px幅、またはCDP等でCSS viewportを明示する。撮影後は `document.documentElement.scrollWidth` が `clientWidth` を超えていないか、または同等の方法で横はみ出しがないことを確認する。
- モバイルの1カラム化したGrid/Flex内に作品画像や詳細情報を置く場合、子要素へ `min-width: 0` を設定し、画像の固有幅や長いテキストで親要素を横に押し広げない
- `_headers` と `_redirects` は公開設定に関わるため、削除や移動はしない（整理用コピーは `hosting-config/` を参照）
- 内部リンク（`*.html`）はHTMLの相対リンクを正とし、JSで一括書き換えしない
- `_redirects` は公開環境での実挙動を確認しない限り拡張しない（不要なrewrite追加を禁止）
- 作品情報を追加・修正したら、`data.js` を正本として更新し、`node scripts/generate-work-pages.js` でルート直下の `work-*.html` 詳細ページを再生成する（生成物は個別手編集しない）
- `data.js` の `year` / `technique` / `size` / `caption` に、取り込み時の見出し残り（例: `技法：`, `サイズ：`, `キャプション：`）を値として入れない。未設定項目は空文字にし、表示側で `—` に落とす

## PC / モバイル構成差分ルール（維持必須）
- レイアウト分岐の基準は `760px` / `520px` とし、`app.js` の `isMobile: (max-width: 760px)` 判定と `styles.css` のメディアクエリを一致させる
- `760px` 以下（モバイル）では、全体レイアウトを基本1カラム基調に切り替える。ただし作品一覧（`data-gallery-layout="compact"`）は作品の比較性を優先し、基本は横に2作品並べる
- `760px` 以下の一覧（`data-gallery-layout="compact"`）は、通常作品では共通枠内での全体表示を維持する。横長作品も含め横に2作品表示で統一する
- モバイルの銅版画一覧も、横長作品を含め横2作品を維持する。ただし画像本体は左右余白で抑え、他作品より強く主張しすぎない表示にする
- `760px` 以下では一覧（`compact`）の詳細情報を抑制する（`caption-meta-list` / `caption-text` / `caption-toggle` 非表示）
- `520px` 以下でも、作品一覧は横2作品基本を維持する。古い「カード列を1列化する」方針は作品一覧には適用しない
- 作品一覧は表示サイズ選択UIを置かず、常に `compact` 相当の一覧表示に固定する
- 作品一覧ページには表示順切替（デフォルト / 制作年度順 / 作品サイズ順）を置き、TOPの Selected Works には適用しない
- デジタル作品一覧の表示順切替は「制作年度順 / カテゴリー順」とし、作品サイズ順は表示しない。ミニキャラのカテゴリー順では猫作品を先に表示する
- ミニキャラ一覧の初期表示は「カテゴリー順」とし、猫作品を先に表示する。利用者が表示順を切り替えた後の同一ページ内再描画では選択状態を維持する
- 一覧画像生成ではJPEGのEXIF orientationを画素へ反映してorientation 1へ正規化してからJPEG/AVIF派生画像を作る。向き付きJPEGをそのままAVIF化しない
- 通常の作品一覧ページは1ページ15作品を基準とする。TOPの Selected Works と販売一覧にはこのページサイズを適用しない
- 画像ビューア表示中は言語切替ボタンを非表示にする（重なり防止のため `body.viewer-open .lang-switch` を維持）
- 作品の拡大鑑賞は全画面画像ビューアに集約する。作品詳細ページ内のメイン画像は、通常クリック/タップで全画面画像ビューアを開く入口とし、ページ内画像そのものへズーム・パンを分散実装しない。PC（hover/fine pointer）は全画面ビューア内の画像上ホイールで1〜5倍にズーム/ズームアウトし、拡大後はドラッグで移動、ダブルクリックで1倍・中央へ戻す。モバイルは全画面ビューア内でピンチズーム・ドラッグ移動・ダブルタップリセットを行う。一覧画像・サムネイルにはズーム・パンを適用しない。画像切替・ビューア終了時も必ずリセットする
- 全画面ビューアは作品画像をタップしても閉じない。1倍時に作品外の暗い背景をタップした場合だけ閉じ、拡大中に暗い背景をタップした場合は閉じずに1倍・中央へ戻す。`touch-action: none` は全画面画像ビューアに限定する
- 作品詳細ページのメイン画像と全画面ビューアの画像読み込みが1秒を超えた場合だけ、回転表示を伴う「読み込み中」を表示する。1秒未満では表示せず、読み込み完了時は即時非表示、失敗時は回転表示を止めてエラー文言へ切り替える
- 作品詳細ページの「作品一覧へ」は、作品詳細に入る直前にいた一覧ページURLへ戻す（直接アクセス時は作品カテゴリの一覧へ戻す）
- モバイルの横スクロール誘導は同じ位置にバーを重複表示しない。OS標準バーの色指定が効かない場合は、標準バーを非表示にして操作可能なサイト側バーへ置換する

## トップヒーロー運用ルール（再現性必須）
- ヒーロータイトルは `data-i18n-html="top_hero_title"` を使う（HTML入り文言のため `data-i18n` は使わない）
- 作家名の直下には活動分野「木版画を中心に制作している作家。」を一行で表示し、作家ステートメントより弱い階層を維持する。作家名との間隔は12px、説明文から下の区切り線までは8pxを基準とする
- トップの切替画像は data-selected-works の公開候補全点を表示する
- トップの `View Details` は作品より強く見せず、PC13px・モバイル11pxを基準に、画像を押せる補助導線として認識できる大きさを維持する
- 販売可能な作品詳細では、既存の `shopStatus` と `shopUrl` を使い「販売中」とBASE販売ページへのリンクを一体で表示する。販売ページ上部では、購入手続きがBASEショップで行われることを短い説明文で事前に伝える
- 候補には「木版画かつ1000mm超」を2点以上含める
- 切替画像は《灯りの下で》を先頭に固定し、残りはページ読み込みごとに順序のみシャッフルする
- 1000mm超判定は `size` の数値（幅または高さ）で行う

## 公開前チェック
- `data.js` 内の `image` / `images[]` 参照先ファイルが1件も欠落していないことを確認する
- 画像差し替えを含む公開では、ローカル作業コピーと公開リポジトリの対象画像SHA-1を照合して一致させる
- 全ページでナビリンク・言語切替・ギャラリー描画・画像ビューアが動作する
- 作品キャプションの折りたたみ（続きを読む/閉じる）が機能する
- i18n切替後に title/見出し/導線文言が欠落しない
- 主要画像に不正な向き・欠落がない
- TOPから各ページ（版画/木版画/銅版画/デジタル/漫画/Profile/販売）への遷移が公開URLで成功する

## 参照順序
1. `docs/update_workflow.md`
2. `docs/portfolio_rules.md`
3. `docs/design.md`
4. `docs/captions_style.md`
5. `docs/seo.md`
6. `docs/news_updates.md`

- Profileの展示歴・受賞歴・学歴は生成スクリプトで年月と本文を別spanに出力する。年月は固定幅の列、本文はminmax(0, 1fr)の列に置き、折り返しを年月欄へ回り込ませない。



- Selected Worksのホバーは画像枠内で画像のみ1.03倍、カテゴリーボックス・問い合わせ・配信登録枠は1.01倍、通常ボタンは1.025倍を基準とする。hover可能なfine pointerに限定し、無効ボタン・画像ビューア操作は対象外、prefers-reduced-motionでは拡大とtransitionを無効にする。

- 全ページの背景は薄いニュートラルグレー（--paper: #f5f5f5）の単色とし、グラデーションは使わない。作品画像とカードの白背景は維持する。
- 通常作品一覧のportfolio-captionは販売カードと同系統の「作品名→サイズ」で表示し、価格を出さない。モバイルでも短いメタ情報を表示する。この新仕様では旧compact表示のタイトル・メタ情報の非表示ルールよりportfolio-captionを優先する。詳細ページのキャプションは変更しない。

- TOPのヒーロー画像もfine pointer時のみ枠内で1.03倍のホバー拡大を行う。動作軽減設定では無効にする。作品一覧は実際の横並び行ごとに画像枠・タイトル・サイズ欄の最大高さを共有し、キャプションの開始位置を揃える。画像読込・幅変更・再描画時に再計測し、固定行数で文字を切らない。

- 作品一覧は通常、作品名・サイズのみを表示し、技法・媒体名の行を出さない。「制作年度順」（sortMode=year）ではサイズの代わりに同じ位置・同じ文字サイズで制作年を表示する。他の並び順ではサイズに戻す。どちらも未登録なら「-」を表示し、常に補助情報は1行のブロックとする。作品詳細とdata.jsには制作年・技法・媒体情報を残す。Selected Worksの横スクロール表示はモバイル2列ルールの対象外とする。


- Copper and manga galleries use shared gallery layout rules: no category-specific grid spans, fixed image heights, cropping, or caption heights. Mobile stays two columns; image containment and portfolio-caption alignment match other categories. This supersedes older manga cropping rules.

- トップは薄灰色の背景。PC（769px以上）ではヘッダー直下に本文幅の1pxの区切り線を引き、右側の情報を枠で囲まない。幅760px超は左右間隔を最大52pxとし、左にヒーロー、右に作家名・一言紹介、表示中の作品名・簡略技法・制作年、2列2段のカテゴリーを置く。モバイルは作家名・一言紹介、ヒーロー、カテゴリーの順に縦配置。両方で画像の切り替え開始時に対応カテゴリーの強調色をフェードで移し、同じカテゴリーが続く場合は一度だけ明滅。リンク先は変えない。モバイルでは一言紹介の下を細い横線で区切る。画像直下に左寄せの作品名（明朝14px）と右端の丸囲み「>」（丸と矢印は同色・同じ1px線）を含む行全体を作品詳細リンクにし、進行バーはその下に全幅で表示する。ヒーローは縦長作品の大きさを優先し、画像枠高は従来の1.2倍（420〜828px）。PCでは実画像の縦横比（高さ÷幅）が1.6以上の作品のみ枠いっぱいに表示し、それ以外は拡大前の高さ（350〜690px）で中央に置く。カテゴリーはスクロール後に見えてよい。760px以下は2列2段。お知らせはその下。制作についてはProfileに集約。Selected Worksは非表示だがヒーロー選定用のデータを維持。PCのみView Detailsを残し、BASE導線はヘッダーのバッグのみ。
- Shop routing: all shop entry links go directly to https://komeume1121.base.shop/ in the same tab. Header shop access is a native anchor with the existing bag icon, without a submenu. Never block external links with the internal same-page guard. Legacy shop.html, shop-print.html and shop-digital.html contain only a noindex redirect and fallback link; exclude them from sitemap and metadata generation. Preserve existing BASE product links on artwork detail pages.

- Work visibility: keep work data and source images intact; published:false excludes an artwork from public galleries, featured images, viewers and previous/next navigation. Generate a noindex unavailable stub for its legacy detail URL, exclude it from sitemap, and never expose its image in the stub. Re-enable by removing the flag and regenerating.

- Expanded header menu dismissal: clicking page background or non-interactive header whitespace closes menu-open and resets aria-expanded. Keep the menu body, toggle button, brand link, shop link and language/control clicks untouched. Do not restrict dismissal to a viewport width while a menu is open.

- Gallery pagination: on the final page only, append a native > link after the page numbers to cycle all six lists in one sequence: woodblock -> intaglio -> digital illustration -> mini-character -> four-panel manga -> story manga -> woodblock. Do not loop within the parent category. Render it for a single-page gallery too. Use only an inquiry-style > chevron inside a square matching the numbered page buttons. The chevron is 15px (smaller than the original 18px) and muted gray; do not show destination text visually. Include the localized destination in aria-label/title. Do not intercept this link with numbered-page button handlers; Selected Works is excluded.

- In portfolio list captions, show a literal ASCII hyphen (-) when size is empty; keep the source data empty and preserve the size row alignment.

- Hero slideshow: cycle five published works every 4000ms using a 450ms right-to-left swipe; no visible pause/play label. Holding the image temporarily pauses auto rotation, and release restarts a full 4-second wait. Horizontal held drag/swipe moves to next (left swipe) or previous (right swipe), with reversed animation for previous. Suppress click-through after drags, preserve normal tap-to-detail and vertical page scrolling. Cancelled gestures/focus loss must release the hold. Keep preload, image/detail-link synchronization, reduced-motion immediate changes and timer cleanup on rerender.





- Mobile category heading fine adjustment: raise only the Japanese/main heading by 2px from the centered grid position; preserve subtitle placement and button dimensions.

- Mobile home category group has no outer frame or inset padding. Individual category buttons use a slightly darker 1px #c4c9cf border, 6px corner radius and solid white background. Preserve the two-column layout, existing gaps, label positions and tap targets; do not add heavy borders or shadows.

- Profile basic-information card includes the canonical profile-data.json statement below birth/origin, with the small heading 制作について (profile_statement_title). Generate it with generate-profile-assets.py; use intro_statement_body for the existing Japanese/English translation. Do not duplicate it in another card. The artist CV already contains the statement.

- Manual hero swipes follow the finger/pointer during pointermove using direct translate3d transforms and preloaded/decoded adjacent images. Use a short 120ms release settle (or immediate reduced-motion change), not the 450ms automatic transition. Automatic timing remains 4000ms/450ms. Cache frame width at pointerdown, avoid per-move layout reads, preserve vertical scroll and normal tap, and clear temporary layers/transforms on cancel/stop.

- Hero timing indicator: 3px pale gray (#d3d7dc), grows left-to-right over exactly 4000ms. At timeout force the bar to its endpoint before starting the automatic image transition. Reset it as the slide starts, then start the next 4-second growth after the new image commits. Automatic images travel right-to-left over 450ms; manual drag still follows the finger in either direction with 120ms settle. Preserve hold/hidden-page pauses and reduced-motion behavior.

- Mobile home category main labels are 17px (previously 15px); preserve the existing small English subtitles, 68px minimum button height and vertically centered bilingual label group.

- Artwork detail sales links do not display stock statuses or depend on shopStatus. If shopUrl exists, show only 販売ページを見る → (work_shop_cta) linking to the existing product URL; otherwise render no sales block. Preserve stock fields in data. Static generation and runtime rendering must match.
- All ordinary gallery pages include a muted 11px トップページに戻る link at the bottom left, alongside the existing back-to-top control on the right. Do not add this return-home link to the home gallery or artwork detail pages.
- The December 28 countdown fracture trial was cancelled: no cracks or fragments; retain the plain pale 3px progress bar and synchronized timing.


- Every public document loads page-entry.js in the head to disable native scroll restoration and reset scroll to (0,0) on DOM ready/load/pageshow, including BFCache. Do not restore stored list scroll positions on document entry. Keep pagination/sort/thumbnail and other user-triggered same-document scrolling intact. Preserve list URL/order metadata for detail navigation, not scroll restoration.

- Home refinement: hero always starts with work 12 (灯りの下で), including the static HTML src/alt/detail href and shuffled runtime pool. Keep remaining candidates shuffled and do not restart the pool on language changes. News follows category buttons and precedes the artwork inquiry link. On mobile, author heading is clamp(28px,7.7vw,37px), field 12px/#707882 with 8px gap, and hero gap 14px. Hero height is min(480px,72svh) <=520px / min(548px,72svh) at 521-760px, preserving full-image containment.

- Header home-link brand (Kome Ume) is a restrained navigation label: 30px desktop, 24px in the existing mobile-header media query, 20px <=520px; color #626974. Preserve font family and home-link behavior, and keep the larger Japanese author heading visually primary.
- 登場演出は page-reveal.js で管理し、i18n.js の後に読み込む。タブ内の各ページ初回のみ、見出しやキャプションを画面に入った時に動かす。文字は下から上へ900ms、画像は上から下へ1050msかけて定位置に移動する。トップのヒーロー枠は data-reveal-image を指定。作品一覧は読み込み済みの画像本体が画面に入る時に作品IDごとに一度だけ動かし、ページ送りや並べ替え後は gallery-rendered で再監視する。画像切り替え・詳細画像・ボタン枠には適用せず、動きを減らす設定を尊重する。
- 今後追加する画像・文字にも初回の登場演出を標準適用する。新しいコンテンツ区画に data-reveal-group を指定し、見出し・段落・画像を自動対象にする。その他の文字は data-reveal-text、背景画像や複合画像は data-reveal-image を付け、二重に動かさない。動的な追加は描画後に登録し、初回・再訪・動きを減らす設定を確認する。木版アクセサリーのお知らせタグはタイトルの上に左揃え。
- 四コマ一覧の登場演出はグループ見出しを区切り線ごと動かし、初期表示ではページ名、グループ見出し、作品キャプションの順にする。
- ヒーローの指操作は移動開始時に軸を決め、横スワイプ中に縦へずれても離す時に方向を再判定しない。ヒーローとモバイルの木版アクセサリーは横移動18px以上で1点、表示枠の半分以上で2点を途中で止まらない連続アニメーションで送り戻し、定位置で停止する。縦スクロール・ピンチ・タップはブラウザに任せる。
- 関連作品は幅1100px以上で5点を同時表示し左右ボタンを隠す。木版アクセサリーと幅1100px未満の関連作品のカード列はスクロールバーを隠し、マウス操作時のみスナップを無効にして左ドラッグで任意の位置へ移動できるようにする。左右ボタンとタッチ操作を維持する。ヒーローとカード列は枠外でもマウスドラッグを継続し、移動限界で超過分を捨て、反転直後から追従させる。

- 作品詳細の関連作品は app.js の relatedWorkIds に作品IDを5点指定。非公開・重複・自作品は除外し、不足時は同じ一覧の作品から補う。
- 木版画・銅版画・イラストはおすすめ順を初期表示とし、木版画は app.js の woodRecommendedIds の順に並べる。未指定の新作は先頭に制作年度順で表示し、銅版画・イラストは制作年度順を維持する。
- 展示アーカイブの年別記録は profile-data.json の exhibitions から node scripts/apply-site-meta.js で再生成する。展示室は仮イメージであり、実際の展示風景とは区別する。
- 展示詳細がある記録のみ profile-data.json の archive に exhibition-*.html を指定し、展示名に薄い下線を引く。仮ページは noindex とし、正式公開時にメタ情報とサイトマップを更新する。

- 展示歴・展示アーカイブのどちらの更新依頼でも、年月・展示名・会場・任意の詳細リンク archive は profile-data.json の exhibitions だけを編集する。両HTMLは直接編集せず、node scripts/apply-site-meta.js --exhibitions-only で同時生成する。プロフィール生成時・コミット時にも両方を同期する。

- 展示一覧・展示詳細にもトップ同様にお問い合わせとメール登録欄を配置。PC・モバイルとも全登録欄は初期状態で閉じる。app.js の newsletterAction にMailchimp公開登録URLが未設定の場合は登録準備中とし入力・送信を無効にする。
- 展示一覧と展示詳細は本文直後に戻るリンクを置き、左にトップ、詳細のみ右に展示一覧を横並びで表示。その下に問い合わせ・登録欄・トップと同じSNS/Contactを配置する。
