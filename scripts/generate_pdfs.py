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

語注の改行分断対策（生成側変換）:
    読み込んだHTMLの .gloss 内だけを対象に、区切り「／」でペア
    （単語＋訳）に分割し、各ペアを white-space: nowrap の span で包んで
    から描画する。区切り「／」は末尾以外のペア側に含めるため、
    行頭に「／」だけが来ることもない。.gloss の外には一切触れない。
    既に nowrap の span で包まれたペア（第1ペアに既存の例外あり）は
    二重に包まれるが、入れ子の nowrap は無害で描画は変わらない。
"""

import re
import sys
from pathlib import Path

from weasyprint import HTML

ROOT = Path(__file__).resolve().parent.parent
MATERIALS_DIR = ROOT / "materials"

_GLOSS_RE = re.compile(r'(<div class="gloss">)(.*?)(</div>)', re.DOTALL)
_GLOSS_SEP = "／"
_NOWRAP_OPEN = '<span style="white-space: nowrap;">'
_NOWRAP_CLOSE = "</span>"


def make_gloss_pairs_unbreakable(html_text: str) -> str:
    """ .gloss 内の各ペア（単語＋訳）を改行不可の単位に変換する。

    .gloss の外側の文字列は一切変更しない。
    """

    def _convert(match: re.Match) -> str:
        inner = match.group(2)
        pairs = inner.split(_GLOSS_SEP)
        wrapped = []
        for i, pair in enumerate(pairs):
            suffix = _GLOSS_SEP if i < len(pairs) - 1 else ""
            wrapped.append(f"{_NOWRAP_OPEN}{pair}{suffix}{_NOWRAP_CLOSE}")
        return match.group(1) + "".join(wrapped) + match.group(3)

    return _GLOSS_RE.sub(_convert, html_text)


def main() -> int:
    html_files = sorted(MATERIALS_DIR.glob("*.html"))
    if not html_files:
        print("materials/ にHTMLファイルがありません。", file=sys.stderr)
        return 1
    for html_path in html_files:
        pdf_path = ROOT / (html_path.stem + ".pdf")
        html_text = html_path.read_text(encoding="utf-8")
        html_text = make_gloss_pairs_unbreakable(html_text)
        HTML(string=html_text, base_url=str(html_path.parent) + "/").write_pdf(
            str(pdf_path)
        )
        print(f"generated: {pdf_path.name} ({pdf_path.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
