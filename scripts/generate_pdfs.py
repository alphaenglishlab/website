#!/usr/bin/env python3
"""materials/ 内の教材HTMLから、公開用PDFを生成するスクリプト。

使い方（リポジトリのルートで実行）:
    python scripts/generate_pdfs.py

動作:
    materials/*.html をすべて読み、同名（拡張子のみ .pdf に変更）の
    PDFをリポジトリ直下に生成する。既存の公開PDFと同名で上書きされる。

生成条件（ローカル再生成と同一）:
    - WeasyPrint（版はワークフロー側で 70.0 に固定）
    - フォント: Noto Sans/Serif CJK JP、Liberation Sans/Serif
      （HTML側の font-family 指定に従う。CIでは apt で導入する）
    - メタデータ（Title / Author）はHTMLの <title> と
      <meta name="author"> から WeasyPrint が自動設定する
    - ページ体裁（A4・余白・ヘッダー・ページ番号・設問の分断回避）は
      各HTML内の @page / CSS で宣言されている
"""

import sys
from pathlib import Path

from weasyprint import HTML

ROOT = Path(__file__).resolve().parent.parent
MATERIALS_DIR = ROOT / "materials"


def main() -> int:
    html_files = sorted(MATERIALS_DIR.glob("*.html"))
    if not html_files:
        print("materials/ にHTMLファイルがありません。", file=sys.stderr)
        return 1
    for html_path in html_files:
        pdf_path = ROOT / (html_path.stem + ".pdf")
        HTML(filename=str(html_path)).write_pdf(str(pdf_path))
        print(f"generated: {pdf_path.name} ({pdf_path.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
