from pathlib import Path
from docx import Document
from docx.shared import Pt, Mm, Cm, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "docs" / "Өндірістік_оқыту_есебі_AirReel_Studio.docx"
SHOTS = ROOT / "docs" / "screenshots"
LOGO = ROOT / "public" / "assets" / "logo.png"


def set_tnr(run, size=14, bold=False, italic=False, underline=False, color=(0, 0, 0)):
    run.font.name = "Times New Roman"
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), "Times New Roman")
    rFonts.set(qn("w:hAnsi"), "Times New Roman")
    rFonts.set(qn("w:eastAsia"), "Times New Roman")
    rFonts.set(qn("w:cs"), "Times New Roman")
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.underline = underline
    run.font.color.rgb = RGBColor(*color)


def configure_a4_margins(section):
    section.page_width = Mm(210)
    section.page_height = Mm(297)
    section.left_margin = Mm(30)
    section.right_margin = Mm(10)
    section.top_margin = Mm(20)
    section.bottom_margin = Mm(20)


def add_page_number_footer(section, start_at=3):
    section.footer.is_linked_to_previous = False
    pgNumType = OxmlElement("w:pgNumType")
    pgNumType.set(qn("w:start"), str(start_at))
    section._sectPr.append(pgNumType)

    p = section.footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)

    r_begin = p.add_run()
    set_tnr(r_begin, size=12)
    fld1 = OxmlElement("w:fldChar")
    fld1.set(qn("w:fldCharType"), "begin")
    r_begin._element.append(fld1)

    r_instr = p.add_run()
    set_tnr(r_instr, size=12)
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    r_instr._element.append(instr)

    r_sep = p.add_run()
    set_tnr(r_sep, size=12)
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "separate")
    r_sep._element.append(fld2)

    r_val = p.add_run(str(start_at))
    set_tnr(r_val, size=12)

    r_end = p.add_run()
    set_tnr(r_end, size=12)
    fld3 = OxmlElement("w:fldChar")
    fld3.set(qn("w:fldCharType"), "end")
    r_end._element.append(fld3)


def add_p(
    doc,
    text="",
    size=14,
    bold=False,
    italic=False,
    underline=False,
    align=WD_ALIGN_PARAGRAPH.JUSTIFY,
    first_indent_cm=1.25,
    line_spacing=1.5,
    space_before=0,
    space_after=0,
    page_break_before=False,
):
    p = doc.add_paragraph()
    p.alignment = align
    fmt = p.paragraph_format
    if first_indent_cm is not None:
        fmt.first_line_indent = Cm(first_indent_cm)
    if line_spacing is not None:
        fmt.line_spacing_rule = WD_LINE_SPACING.MULTIPLE if line_spacing != 1.0 else WD_LINE_SPACING.SINGLE
        if line_spacing != 1.0:
            fmt.line_spacing = line_spacing
    fmt.space_before = Pt(space_before)
    fmt.space_after = Pt(space_after)
    fmt.page_break_before = page_break_before
    if text:
        r = p.add_run(text)
        set_tnr(r, size=size, bold=bold, italic=italic, underline=underline)
    return p


def add_section_heading(doc, text, page_break=True):
    return add_p(
        doc,
        text=text,
        size=14,
        bold=True,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        first_indent_cm=0,
        line_spacing=1.5,
        space_before=0,
        space_after=12,
        page_break_before=page_break,
    )


def add_subsection_heading(doc, text):
    return add_p(
        doc,
        text=text,
        size=14,
        bold=True,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        first_indent_cm=0,
        line_spacing=1.5,
        space_before=12,
        space_after=6,
    )


def add_body(doc, text):
    return add_p(
        doc,
        text=text,
        size=14,
        bold=False,
        align=WD_ALIGN_PARAGRAPH.JUSTIFY,
        first_indent_cm=1.25,
        line_spacing=1.5,
        space_before=0,
        space_after=0,
    )


def add_figure(doc, img_path: Path, caption: str, width_inches=5.6):
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(6)
    p_img.paragraph_format.space_after = Pt(4)
    p_img.paragraph_format.first_line_indent = Cm(0)
    p_img.paragraph_format.keep_with_next = True
    run = p_img.add_run()
    run.add_picture(str(img_path), width=Inches(width_inches))

    add_p(
        doc,
        text=caption,
        size=14,
        bold=False,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        first_indent_cm=0,
        line_spacing=1.5,
        space_before=0,
        space_after=6,
    )


def configure_fixed_toc_table(tbl, col_dxa=(850, 7939, 850)):
    tbl.autofit = False
    tblPr = tbl._tbl.tblPr
    for tag in ("w:tblW", "w:tblLayout", "w:tblBorders", "w:tblCellMar"):
        existing = tblPr.find(qn(tag))
        if existing is not None:
            tblPr.remove(existing)

    total_w = sum(col_dxa)
    tblPr.append(parse_xml(f'<w:tblW {nsdecls("w")} w:w="{total_w}" w:type="dxa"/>'))
    tblPr.append(parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>'))
    tblPr.append(
        parse_xml(
            f'<w:tblBorders {nsdecls("w")}>'
            f'<w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
            f'<w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
            f'<w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
            f'<w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
            f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
            f'<w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
            f'</w:tblBorders>'
        )
    )
    tblPr.append(
        parse_xml(
            f'<w:tblCellMar {nsdecls("w")}>'
            f'<w:top w:w="50" w:type="dxa"/>'
            f'<w:left w:w="110" w:type="dxa"/>'
            f'<w:bottom w:w="50" w:type="dxa"/>'
            f'<w:right w:w="110" w:type="dxa"/>'
            f'</w:tblCellMar>'
        )
    )

    old_grid = tbl._tbl.find(qn("w:tblGrid"))
    if old_grid is not None:
        tbl._tbl.remove(old_grid)
    new_grid = OxmlElement("w:tblGrid")
    for w in col_dxa:
        gc = OxmlElement("w:gridCol")
        gc.set(qn("w:w"), str(w))
        new_grid.append(gc)
    tbl._tbl.insert(1, new_grid)


def set_cell_width_dxa(cell, w_dxa: int):
    tcPr = cell._tc.get_or_add_tcPr()
    old = tcPr.find(qn("w:tcW"))
    if old is not None:
        tcPr.remove(old)
    tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{w_dxa}" w:type="dxa"/>'))


def build_report():
    doc = Document()
    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(14)

    # Section 1: Title page + TOC (no page numbers)
    sec1 = doc.sections[0]
    configure_a4_margins(sec1)

    # --- PAGE 1: TITLE PAGE ---
    add_p(doc, "«Astana IT University» ЖШС колледжі", size=14, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, first_indent_cm=0, line_spacing=1.15)
    for _ in range(5):
        add_p(doc, "", size=14, first_indent_cm=0, line_spacing=1.15)

    add_p(
        doc,
        "КМ02. Бағдарламалық қамтамасыздандыру спецификациясына негізделген алгоритм және блок-схема құру",
        size=14,
        bold=False,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        first_indent_cm=0,
        line_spacing=1.15,
    )
    add_p(doc, "ӨНДІРІСТІК ОҚЫТУ ЕСЕБІ", size=14, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, first_indent_cm=0, line_spacing=1.15, space_before=6, space_after=6)
    add_p(
        doc,
        "Тақырыбы: «AirReel Studio — Жасанды интеллект негізіндегі қазақша бейне-монтаж және сценарий құрастыру веб-платформасын әзірлеу»",
        size=14,
        bold=False,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        first_indent_cm=0,
        line_spacing=1.15,
    )

    for _ in range(5):
        add_p(doc, "", size=14, first_indent_cm=0, line_spacing=1.15)

    for line in [
        "Тобы: БҚ2503",
        "Студенттің аты-жөні: Сарсенбай Ахмет",
        "Пән оқытушысы: Таңжарбаева М.А.",
    ]:
        p = add_p(doc, line, size=14, bold=False, align=WD_ALIGN_PARAGRAPH.LEFT, first_indent_cm=0, line_spacing=1.25)
        p.paragraph_format.left_indent = Cm(8.5)

    for _ in range(5):
        add_p(doc, "", size=14, first_indent_cm=0, line_spacing=1.15)

    add_p(doc, "Астана, 2026 ж", size=14, bold=False, align=WD_ALIGN_PARAGRAPH.CENTER, first_indent_cm=0, line_spacing=1.15)

    # --- PAGE 2: МАЗМҰНЫ ---
    add_section_heading(doc, "МАЗМҰНЫ", page_break=True)

    col_dxa = (850, 7939, 850)  # 1.5 cm | 14.0 cm | 1.5 cm (fits 17.0 cm printable width)
    toc_rows = [
        ("Кіріспе", "", "3"),
        ("1", "ЗАМАНАУИ БЕЙНЕ-МОНТАЖ ЖӘНЕ ИИ ПЛАТФОРМАЛАРЫНА ШОЛУ", "4"),
        ("1.1", "Қысқа бейне өндірісінде қолданылатын платформалар мен технологиялар", "4"),
        ("1.2", "Қолданыстағы платформалардың артықшылықтары мен кемшіліктері", "5"),
        ("2", "AIRREEL STUDIO ВЕБ-ПЛАТФОРМАСЫН ӘЗІРЛЕУ", "7"),
        ("2.1", "Жобаны құру мақсаты, қолданылған тілдер және технологиялар стекі", "7"),
        ("2.2", "Платформаның негізгі мүмкіндіктері, қауіпсіздігі және тестілеу", "7"),
        ("2.3", "AirReel Studio интерфейсі мен жұмыс нәтижелеріне шолу", "8"),
        ("ҚОРЫТЫНДЫ", "", "12"),
        ("ҚОЛДАНЫЛҒАН ӘДЕБИЕТТЕР ТІЗІМІ", "", "13"),
    ]
    tbl = doc.add_table(rows=len(toc_rows), cols=3)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    configure_fixed_toc_table(tbl, col_dxa)

    for i, (c0, c1, c2) in enumerate(toc_rows):
        row_cells = tbl.rows[i].cells
        if c1 == "":
            row_cells[0].merge(row_cells[1])
            set_cell_width_dxa(row_cells[0], col_dxa[0] + col_dxa[1])
            set_cell_width_dxa(row_cells[2], col_dxa[2])
            p0 = row_cells[0].paragraphs[0]
            p0.paragraph_format.space_before = Pt(0)
            p0.paragraph_format.space_after = Pt(0)
            p0.paragraph_format.line_spacing = 1.15
            r0 = p0.add_run(c0)
            set_tnr(r0, size=14, bold=True)

            p2 = row_cells[2].paragraphs[0]
            p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p2.paragraph_format.space_before = Pt(0)
            p2.paragraph_format.space_after = Pt(0)
            p2.paragraph_format.line_spacing = 1.15
            r2 = p2.add_run(c2)
            set_tnr(r2, size=14)
        else:
            is_main = c0 in ("1", "2")
            for j, txt in enumerate((c0, c1, c2)):
                set_cell_width_dxa(row_cells[j], col_dxa[j])
                p = row_cells[j].paragraphs[0]
                p.paragraph_format.space_before = Pt(0)
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.15
                if j == 2:
                    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = p.add_run(txt)
                set_tnr(r, size=14, bold=is_main)

    # --- SECTION 2: КІРІСПЕ onwards (page numbers starting from 3) ---
    sec2 = doc.add_section(WD_SECTION.NEW_PAGE)
    configure_a4_margins(sec2)
    add_page_number_footer(sec2, start_at=3)

    # --- КІРІСПЕ ---
    add_section_heading(doc, "КІРІСПЕ", page_break=False)
    add_body(
        doc,
        "Қазіргі уақытта Reels, YouTube Shorts және TikTok сияқты қысқа бейнелер ақпарат бөлісудің және аудитория тартудың негізгі арнасына айналды. Бір қысқа ролик дайындау үшін автор сценарий жазуы, кадрлар іздеуі, оларды таймлайнда қиып-құрастыруы, субтитр қосуы және түсін реттеуі қажет. Бұл жұмыстардың бәрін бөлек-бөлек бағдарламада істеу көп уақыт алады.",
    )
    add_body(
        doc,
        "Көптеген танымал бейне-редакторлар компьютерге орнатуды және жоғары жүйелік ресурстарды талап етеді. Ал веб-сервистердің басым бөлігі ағылшын немесе орыс тіліне негізделген, қазақ тіліндегі табиғи сценарий жазуды, караоке-субтитрлерді және YouTube арнасының бағытын ескеріп идея ұсынуды қолдамайды. Сонымен қатар, жоғары сапада жүктеу кезінде ақылы жазылым немесе су таңбасы (watermark) кездеседі.",
    )
    add_body(
        doc,
        "Осы кемшіліктерді ескере отырып, өндірістік оқыту аясында AirReel Studio веб-платформасы әзірленді. Бұл қосымша браузердің өзінде тақырып бойынша қазақша сценарий мен сториборд құрастыруға, Pixabay қорынан фото мен видео кадрлар табуға, NLE таймлайнында өңдеуге және дайын роликті MP4, .SRT немесе ZIP түрінде жүктеуге мүмкіндік береді.",
    )
    add_body(
        doc,
        "Есептің бірінші бөлімінде бейне-монтаж саласындағы жалпы платформалар мен қолданылатын технологиялар қарастырылып, олардың әлсіз тұстары талданады. Екінші бөлімде AirReel Studio жобасының архитектурасы, қолданылған бағдарламалау тілдері, қауіпсіздік пен тестілеу нәтижелері және дайын интерфейстің скриншоттары ұсынылады.",
    )

    # --- SECTION 1 ---
    add_section_heading(doc, "1 ЗАМАНАУИ БЕЙНЕ-МОНТАЖ ЖӘНЕ ИИ ПЛАТФОРМАЛАРЫНА ШОЛУ", page_break=True)
    add_subsection_heading(doc, "1.1 Қысқа бейне өндірісінде қолданылатын платформалар мен технологиялар")

    add_body(
        doc,
        "Бейне өңдеу нарығында бүгінде десктоптық және онлайн платформалар қатар қолданылады. Негізгі өкілдері ретінде CapCut, Adobe Premiere Pro, Canva Video, Runway ML, Descript және OpusClip жүйелерін атауға болады. Олар бейнені кесу, түс сүзгілерін (LUT) қолдану, дыбыс деңгейін реттеу және сөйлеуді мәтінге айналдыру қызметтерін атқарады.",
    )
    add_body(
        doc,
        "Веб-форматтағы бейне-монтаж жүйелерін құру кезінде әдетте ортақ стандартты технологиялар пайдаланылады. Кадрларды, мәтіндерді және визуалды эффектілерді экранға шығару үшін HTML5 Canvas 2D немесе WebGL қолданылады. Ал дайын бейнені пайдаланушы құрылғысына жазып алу үшін браузердің кіріктірілген MediaRecorder API және WebCodecs мүмкіндіктері, оффлайн жұмыс пен жылдам кэштеу үшін Service Worker (PWA) пайдаланылады.",
    )
    add_body(
        doc,
        "Мұндай жобаларда жасанды интеллект пен сыртқы медиа банктерді қосу үшін серверсіз (Serverless) бұлттық функциялар — мысалы, Firebase Cloud Functions немесе Node.js серверлері қолданылады. Бұл тәсіл OpenAI және Pixabay API кілттерін клиенттік браузерден жасырын ұстауға, сұраныстарды сүзгіден өткізуге және пайдаланушы жобаларын NoSQL дерекқорда (Cloud Firestore) сақтауға мүмкіндік береді (сурет 1.1.1).",
    )

    add_figure(
        doc,
        SHOTS / "00_architecture.png",
        "Сурет 1.1.1 – Заманауи ИИ бейне-монтаж веб-платформасының жалпы архитектурасы.",
        width_inches=5.8,
    )

    add_subsection_heading(doc, "1.2 Қолданыстағы платформалардың артықшылықтары мен кемшіліктері")
    add_body(doc, "Қолданыстағы танымал платформаларды салыстыру кезінде олардың негізгі артықшылықтары ретінде мыналарды бөліп көрсетуге болады:")
    add_body(doc, "1. Кәсіби монтаж құралдары: Adobe Premiere Pro мен CapCut күрделі ауысуларды, кілттік кадрларды және түс коррекциясын терең баптауға мүмкіндік береді.")
    add_body(doc, "2. Дайын үлгілер қоры: Canva және CapCut Web әлеуметтік желі форматтарына (9:16, 16:9) бейімделген шаблондарды ұсынады.")
    add_body(doc, "3. Автоматты субтитрлеу: Descript және OpusClip ағылшын тіліндегі аудионы жылдам танып, мәтінге түсіреді.")

    add_body(doc, "Сонымен бірге, қазақ тілді авторлар үшін бұл платформаларда бірнеше нақты кемшіліктер анықталды:")
    add_body(doc, "1. Қазақ тіліндегі сценарий мен субтитр сапасының төмендігі: шетелдік ЖИ жүйелері қазақ тілінің ерекшеліктерін дұрыс түсінбейді, сөйлемдер сөзбе-сөз аударма сияқты шығады.")
    add_body(doc, "2. Ақылы шектеулер мен су таңбасы: тегін нұсқаларда жоғары сапада экспорттау, субтитр стильдерін қолдану немесе ЖИ сұраныстары шектелген.")
    add_body(doc, "3. Жүйелік салмақ: десктоптық редакторлар көп жедел жад пен диск орнын алады, ал қарапайым ролик жасау үшін интерфейсі тым күрделі.")
    add_body(doc, "4. YouTube арнасын талдау мен монтаждың бөлек болуы: арна бағытына қарай идея беріп, оны бірден таймлайнға түсіретін бірыңғай қазақша веб-орта жоқ. Осы кемшіліктерді жою үшін біз AirReel Studio платформасын жасап шықтық.")

    # --- SECTION 2 ---
    add_section_heading(doc, "2 AIRREEL STUDIO ВЕБ-ПЛАТФОРМАСЫН ӘЗІРЛЕУ", page_break=True)
    add_subsection_heading(doc, "2.1 Жобаны құру мақсаты, қолданылған тілдер және технологиялар стекі")

    add_body(
        doc,
        "AirReel Studio платформасы алдыңғы бөлімде көрсетілген мәселелерді шешу үшін әзірленді. Негізгі мақсат — ешқандай қосымша бағдарлама орнатпай-ақ, браузерде қазақ тілінде сценарий құрастыруға, кадрларды реттеуге және роликті су таңбасынсыз экспорттауға болатын жеңіл әрі жылдам студия жасау.",
    )
    add_body(
        doc,
        "Платформаның клиенттік бөлігі (Frontend) HTML5, CSS3 және таза JavaScript (ES2023+) тілдерінде жазылды. Ауыр сыртқы фреймворктардың орнына таза DOM және Canvas 2D API қолданылды, бұл беттің тез жүктелуін және превью ойнатудың кідіріссіз жұмысын қамтамасыз етеді. Дайын бейнені жинау үшін MediaRecorder API, ал .SRT субтитр мен кадрларды архивтеу үшін кіріктірілген CRC32/ZIP генераторы іске асырылды.",
    )
    add_body(
        doc,
        "Серверлік бөлік (Backend) Node.js 20 ортасында Firebase Cloud Functions v2 (functions/index.js және functions/lib/helpers.js) арқылы құрылды. Серверде үш қызмет жұмыс істейді: apiAi (OpenAI gpt-6-luna / gpt-4o-mini арқылы қазақша сториборд пен редактор пәрмендерін қайтарады), apiMedia (Pixabay API арқылы фото/видео іздеп, 24 сағаттық кэште сақтайды және CORS-прокси қызметін атқарады) және apiAnalyzeChannel (YouTube арнасының RSS және метадеректерін талдайды).",
    )
    add_body(
        doc,
        "Пайдаланушыларды тіркеу және жобаларды бұлтта сақтау үшін Firebase Authentication пен Cloud Firestore таңдалды. Дерекқорға рұқсатсыз кіруді болдырмау үшін firestore.rules ережелері жазылды, ал оффлайн қолжетімділік үшін Service Worker (public/sw.js) қосылды. Барлық негізгі логика Node.js node:test ортасында 20 автоматты тестпен тексерілген.",
    )

    add_subsection_heading(doc, "2.2 Платформаның негізгі мүмкіндіктері, қауіпсіздігі және тестілеу")
    add_body(
        doc,
        "AirReel Studio ролик жасау процесін толық қамтиды. Басты бетте пайдаланушы тақырып енгізсе немесе YouTube арнасын тіркесе, жүйе 4–6 сахнадан тұратын дайын сценарий, диктор мәтіні, экран жазуы (overlayText), әр сахнаның ұзақтығы және кадр іздеу сұраныстарын автоматты түрде дайындайды. Желі немесе API қолжетімсіз болған жағдайда да жергілікті генератор жұмысты тоқтатпайды.",
    )
    add_body(
        doc,
        "Редактор бөлімінде көп жолақты таймлайн, сахнаны екіге бөлу (Split), көшіру (Duplicate), Undo/Redo тарихы, 9:16 және 16:9 форматтарына ауысу, түс сүзгілері (Табиғи, Кино, Неон, Жылы) және 4 түрлі субтитр стилі (Классика, Karaoke, Hormozi, Неон) бар. Дайын жобаны .mp4 видео, .srt субтитр, .zip архив немесе .airreel.json файлы түрінде сақтауға болады.",
    )
    add_body(
        doc,
        "Жобаны тестілеу кезінде қауіпсіздік пен тұрақтылық бойынша 9 қате анықталып түзетілді: YouTube және медиа проксиінде бөгде немесе ішкі желі сілтемелерін бұғаттайтын SSRF сүзгісі қойылды, прокси файл көлемі 25 МБ және 15 секундтық таймаутпен шектелді, хабарламалардағы XSS қаупі escapeHtml() арқылы жабылды, сондай-ақ JSON импорты мен Firestore шектеулері толық тексерілді. Түзетуден кейін 20 автоматты тесттің барлығы сәтті өтті.",
    )

    add_subsection_heading(doc, "2.3 AirReel Studio интерфейсі мен жұмыс нәтижелеріне шолу")
    add_body(
        doc,
        "Қосымшаның интерфейсі жарық (Басты бет) және қараңғы (NLE Редактор) тақырыптарды үйлестіре отырып жасалған. Барлық негізгі басқару элементтері қолжетімді әрі қазақ тілінде түсінікті етіп орналастырылған. Сурет 2.3.1-де платформаның логотипі көрсетілген.",
    )
    add_figure(doc, LOGO, "Сурет 2.3.1 – AirReel Studio қосымшасының логотипі.", width_inches=1.8)

    add_body(
        doc,
        "Басты бетте ИИ-продюсер чаты, YouTube арнасын тіркеу панелі, дайын тақырып үлгілері және генерацияланған сахналардың сториборд картасы орналасқан (сурет 2.3.2). Пайдаланушы осы беттің өзінде роликтің ырғағын қарап, .SRT немесе MP4 түрінде жүктей алады.",
    )
    add_figure(doc, SHOTS / "01_home.png", "Сурет 2.3.2 – AirReel Studio басты беті және сториборд картасы.", width_inches=5.8)

    add_body(
        doc,
        "«Редактор» бөлімінде орталық превью, сол жақта ИИ-режиссер мен медиа қоры, оң жақта Сценарий, Текст, Субтитр, Анимация, Түс және Дыбыс қойындылары орналасқан (сурет 2.3.3). Бұл көріністе Караоке стиліндегі субтитрлердің нақты уақыттағы жұмысы көрсетілген.",
    )
    add_figure(doc, SHOTS / "02_editor_subtitles.png", "Сурет 2.3.3 – NLE бейне редакторы, таймлайн және Караоке субтитр режимі.", width_inches=5.8)

    add_body(
        doc,
        "«Түс» қойындысында «Неон» LUT сүзгісін таңдап, жарықтық, контраст, қанықтық және виньетка деңгейін реттеуге, сондай-ақ жоғарғы панельден форматты 16:9 күйіне ауыстыруға болады (сурет 2.3.4).",
    )
    add_figure(doc, SHOTS / "03_editor_color.png", "Сурет 2.3.4 – Түс сүзгілері (Неон LUT) және 16:9 формат баптауы.", width_inches=5.8)

    add_body(
        doc,
        "«Жобалар» терезесінде сақталған жобаларды атауы бойынша іздеу, көшірмесін жасау, JSON форматында экспорттау/импорттау және дайын үлгілерді ашу мүмкіндігі іске асырылған (сурет 2.3.5).",
    )
    add_figure(doc, SHOTS / "04_saved_projects.png", "Сурет 2.3.5 – Жобалар менеджері (іздеу, JSON экспорт/импорт және үлгілер).", width_inches=5.8)

    # --- ҚОРЫТЫНДЫ ---
    add_section_heading(doc, "ҚОРЫТЫНДЫ", page_break=True)
    add_body(
        doc,
        "Өндірістік оқыту тәжірибесі барысында AirReel Studio веб-платформасы жобаланып, толық жұмыс істейтін күйге жеткізілді. Зерттеу нәтижесінде қолданыстағы шетелдік редакторлардың басты кемшіліктері — қазақ тіліндегі ЖИ сценарий генерациясының жоқтығы, ақылы шектеулер мен күрделі орнату талаптары ескеріліп, соларды шешетін бірыңғай веб-құрал жасалды.",
    )
    add_body(
        doc,
        "Жобада клиенттік бөлік (HTML5, CSS3, JavaScript, Canvas 2D, MediaRecorder, PWA) пен серверлік бөлік (Node.js 20, Firebase Cloud Functions v2, Cloud Firestore, OpenAI API, Pixabay API) өзара тиімді байланыстырылды. Қауіпсіздік тұрғысынан SSRF, XSS және дерекқор валидациясы тексеріліп, 20 автоматты тестпен расталды.",
    )
    add_body(
        doc,
        "Алдағы уақытта жобаны дамыту барысында бұлттық серверлік MP4 рендерингті, қазақ тіліндегі нейрондық дыбыстауды (TTS) және дайын бейнені әлеуметтік желілерге тікелей жариялау функциясын қосу жоспарланып отыр.",
    )

    # --- ҚОЛДАНЫЛҒАН ӘДЕБИЕТТЕР ТІЗІМІ ---
    add_section_heading(doc, "ҚОЛДАНЫЛҒАН ӘДЕБИЕТТЕР ТІЗІМІ", page_break=True)
    refs = [
        "1. MDN Web Docs — Canvas API және MediaStream Recording API құжаттамасы: https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder",
        "2. Firebase Cloud Functions v2 ресми нұсқаулығы: https://firebase.google.com/docs/functions",
        "3. Cloud Firestore Security Rules қауіпсіздік ережелері: https://firebase.google.com/docs/firestore/security/get-started",
        "4. OpenAI Platform API — Chat Completions және JSON mode: https://platform.openai.com/docs/api-reference",
        "5. Pixabay REST API құжаттамасы (фото және бейне іздеу): https://pixabay.com/api/docs/",
        "6. Node.js Test Runner (node:test) ресми құжаттамасы: https://nodejs.org/api/test.html",
        "7. Web.dev — Progressive Web Apps (PWA) және Service Worker нұсқаулығы: https://web.dev/learn/pwa",
        "8. OWASP — Server-Side Request Forgery (SSRF) және XSS қорғаныс стандарттары: https://owasp.org/www-community/attacks/Server_Side_Request_Forgery",
        "9. YouTube Data Feeds (RSS) және арна метадеректерін талдау: https://developers.google.com/youtube/v3",
        "10. AirReel Studio жобасының техникалық құжаттамасы мен тестілеу есебі (README.md, PRACTICAL_WORK_10_TESTING_REPORT.md).",
    ]
    for ref in refs:
        add_p(
            doc,
            text=ref,
            size=14,
            bold=True,
            underline=True,
            align=WD_ALIGN_PARAGRAPH.LEFT,
            first_indent_cm=0,
            line_spacing=1.5,
            space_before=0,
            space_after=4,
        )

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(OUT_PATH))
    print(f"Generated: {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    build_report()
