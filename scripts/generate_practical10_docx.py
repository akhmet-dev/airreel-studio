from pathlib import Path
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

OUT_PATH = Path(__file__).resolve().parent.parent / "docs" / "Практикалық_жұмыс_10_Есеп_AirReel.docx"


def set_cell_shading(cell, fill_hex: str):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_table_borders(table, color="94A3B8", sz="4"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideH w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideV w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def style_run(run, size=11, bold=False, italic=False, color=None, font_name="Times New Roman"):
    run.font.name = font_name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), font_name)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    if color:
        run.font.color.rgb = RGBColor(*color)


def add_heading_para(doc, text, size=14, bold=True, align=WD_ALIGN_PARAGRAPH.LEFT, space_before=10, space_after=4, color=(15, 23, 42)):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    r = p.add_run(text)
    style_run(r, size=size, bold=bold, color=color)
    return p


def add_body_para(doc, text, size=11, bold=False, italic=False, space_after=4, color=(15, 23, 42)):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    r = p.add_run(text)
    style_run(r, size=size, bold=bold, italic=italic, color=color)
    return p


def add_styled_table(doc, headers, rows, col_widths=None, header_bg="E2E8F0"):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(table)

    hdr_cells = table.rows[0].cells
    for j, h in enumerate(headers):
        set_cell_shading(hdr_cells[j], header_bg)
        p = hdr_cells[j].paragraphs[0]
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run(h)
        style_run(r, size=10, bold=True)
        if col_widths and j < len(col_widths):
            hdr_cells[j].width = Inches(col_widths[j])

    for i, row in enumerate(rows):
        cells = table.rows[i + 1].cells
        for j, val in enumerate(row):
            p = cells[j].paragraphs[0]
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            r = p.add_run(str(val))
            style_run(r, size=9.5, bold=(j == 0 and len(headers) == 2))
            if col_widths and j < len(col_widths):
                cells[j].width = Inches(col_widths[j])

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(4)
    return table


def build_doc():
    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(0.75)
        section.bottom_margin = Inches(0.75)
        section.left_margin = Inches(0.75)
        section.right_margin = Inches(0.75)

    add_heading_para(
        doc,
        "Практикалық жұмыс №10: Жобаны тестілеу және қателерді түзету",
        size=15,
        bold=True,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        space_before=0,
        space_after=8,
    )

    add_body_para(
        doc,
        "Жоба атауы: AirReel Studio — Қазақша ИИ режиссер, Deep Search сценарий генераторы және CapCut-стиліндегі бейне редакторы (Web / PWA + Firebase Cloud Functions v2 + Firestore).",
        bold=True,
        space_after=6,
    )
    add_body_para(
        doc,
        "Тестілеу мақсаты — жобаның барлық негізгі және қосымша функцияларының күтілгендей жұмыс істейтінін дәлелдеу, шекті, қате және бос деректермен тексеріп, пайдаланушы көрмей тұрып қателерді табу және түзету.",
        space_after=6,
    )

    # 1-тапсырма
    add_heading_para(doc, "1-тапсырма. Тест жоспарын құру", size=13, bold=True, space_before=8)
    add_body_para(
        doc,
        "Жобаның негізгі және қосымша функциялары маңыздылығы бойынша сұрыпталып, тексеру реті анықталды (алдымен маңыздылығы жоғары функциялар тексеріледі):",
    )

    plan_rows = [
        ["1", "ИИ сценарий генерациясы (apiAi / validateAiPrompt)", "Жоғары", "Автоматты + Қолмен", "Backend & QA"],
        ["2", "Медиа прокси және SSRF/өлшем қорғанысы (apiMedia)", "Жоғары", "Автоматты тест", "Backend & Қауіпсіздік"],
        ["3", "YouTube арнасын талдау (apiAnalyzeChannel)", "Жоғары", "Автоматты тест", "Backend & QA"],
        ["4", "Жобаны сақтау, JSON импорт және Firestore сәйкестігі", "Жоғары", "Автоматты тест", "Frontend & DB"],
        ["5", "Авторизация валидациясы және XSS қорғанысы (showToast)", "Жоғары", "Автоматты + Қолмен", "Frontend & Қауіпсіздік"],
        ["6", "Таймлайн, .SRT субтитр және ZIP экспорты", "Орташа", "Автоматты тест", "Frontend & QA"],
        ["7", "PWA оффлайн кэш және статикалық активтер (sw.js)", "Орташа", "Автоматты + Қолмен", "Frontend & DevOps"],
    ]
    add_styled_table(
        doc,
        ["№", "Функция", "Маңыздылығы", "Тексеру түрі", "Жауапты (топта)"],
        plan_rows,
        col_widths=[0.4, 2.5, 1.0, 1.4, 1.4],
    )

    add_body_para(doc, "Тестілеу түрлері:", bold=True, space_after=3)
    types_rows = [
        ["Модульдік тестілеу", "Жеке функция немесе модуль дұрыс жұмыс істей ме (helpers.js, fmtSrt, escapeHtml, validateAuthInput)"],
        ["Интеграциялық тестілеу", "Клиенттік санитайзер мен firestore.rules шектеулері, functions/index.js пен helpers.js бірге жұмыс істей ме"],
        ["Функционалдық тестілеу", "Жоба бастапқы талаптарды орындай ма (TC-01–TC-15 сценарийлері)"],
        ["Регрессиялық тестілеу", "Түзетуден кейін бұрын жұмыс істеген бөліктер бұзылмады ма (20 автоматты тест)"],
        ["Пайдаланушылық тестілеу", "Жобаны пайдалану ыңғайлы ма (қазақша ескертулер, оффлайн хабарлама, таймкодтар)"],
    ]
    add_styled_table(doc, ["Тестілеу түрі", "Не тексеріледі"], types_rows, col_widths=[2.0, 4.7])

    # 2-тапсырма
    add_heading_para(doc, "2-тапсырма. Тест жағдайларын жазу (15 тест жағдайы)", size=13, bold=True, space_before=8)
    add_body_para(
        doc,
        "Әр маңыздылығы жоғары функцияға дұрыс, қате, шекті және бос деректермен 15 тест жағдайы құрастырылды:",
    )

    test_cases = [
        ("TC-01", "ИИ промпт валидациясы (validateAiPrompt — дұрыс дерек)", "Backend модульдері жүктелген", '"  Астана туралы ролик  "', "1. validateAiPrompt() шақыру. 2. Қайтарылған нысанды тексеру.", '{ ok: true, value: "Астана туралы ролик" }', '{ ok: true, value: "Астана туралы ролик" }', "Өтті"),
        ("TC-02", "ИИ промпт валидациясы (қате тип / шекті ұзындық)", "Backend модульдері жүктелген", "12345, { text: 'hack' }, 4001 таңбалы жол", "1. Сан/нысан беру. 2. 4001 таңба беру.", "invalid_prompt және prompt_too_long қатесі", "invalid_prompt және prompt_too_long қайтарылды", "Өтті"),
        ("TC-03", "Медиа прокси хост тексерісі (isAllowedProxyUrl — дұрыс URL)", "helpers.js жүктелген", '"https://cdn.pixabay.com/photo/2024/01/01/test.jpg"', "1. isAllowedProxyUrl(url) шақыру.", "true (рұқсат етіледі)", "true", "Өтті"),
        ("TC-04", "Медиа прокси SSRF қорғанысы (қате/ішкі IP)", "helpers.js жүктелген", '"http://169.254.169.254/latest/meta-data/", "file:///etc/passwd"', "1. Ішкі метадерек IP беру. 2. file:// беру.", "false (бұғатталады)", "false", "Өтті"),
        ("TC-05", "YouTube арна сілтемесін қалыпқа келтіру (дұрыс дерек)", "helpers.js жүктелген", '"@airreel", "UC1234567890123456789012"', "1. normalizeYouTubeUrl() шақыру.", "https://www.youtube.com/@airreel және /channel/UC...", "Дәл сол YouTube URL-дері қайтарылды", "Өтті"),
        ("TC-06", "YouTube арна анализаторы (SSRF URL — қате дерек)", "helpers.js жүктелген", '"https://evil.com/@test", "http://169.254.169.254/"', "1. normalizeYouTubeUrl және validateChannelInput шақыру.", "null және invalid_youtube_url қатесі", "null және invalid_youtube_url қайтарылды", "Өтті"),
        ("TC-07", "Pixabay бет өлшемі (parsePerPage — шекті мәндер)", "helpers.js жүктелген", '"-5", "999", "abc"', "1. parsePerPage() шақыру.", "3, 30, 12 мәндеріне шектеледі", "3, 30, 12", "Өтті"),
        ("TC-08", "Хабарлама XSS қорғанысы (showToast / escapeHtml)", "public/index.html жүктелген", "'<img src=x onerror=\"alert(1)\">'", "1. escapeHtml() шақыру. 2. showToast кодын тексеру.", "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;", "HTML толық экранизацияланды", "Өтті"),
        ("TC-09", "Жобаны санитайзерлеу (0 сақтау және Firestore лимиті)", "Тест ортасы іске қосылды", "bgBrightness=0, title=250 таңба, scenes=120, dur=-10", "1. sanitizeProjectForStorage(proj) шақыру.", "bgBrightness=0, title.length=200, scenes.length=100, dur=1", "Барлық шектеулер дәл сақталды", "Өтті"),
        ("TC-10", "Таймкод және SRT пішімдеу (fmtSrt, fmtTimecode)", "Тест ортасы іске қосылды", "65.5, -10, NaN, Infinity, undefined", "1. Екі функцияны барлық кірістермен шақыру.", "65.5 -> 00:01:05,500 / 01:05.50; қате мән -> 00:00:00,000", "Күтілген нәтиже алынды", "Өтті"),
        ("TC-11", "Ұзақтық және кадр синхрондау (бос / шектен тыс индекс)", "Тест ортасы іске қосылды", "scenes=[], syncElapsed(99), syncElapsed(-3)", "1. totalDur() шақыру. 2. syncElapsed(99) шақыру.", "totalDur()===1, syncElapsed қатесіз шектеледі", "Қатесіз орындалды", "Өтті"),
        ("TC-12", "Data URL декодтау (dataUrlBytes — жарамды және қате URL)", "Тест ортасы іске қосылды", '"data:text/plain;base64,SGVsbG8=", "https://x.com/a,b", null', "1. dataUrlBytes() шақыру.", "'Hello' байттары және қалғандарына null", "'Hello' және null", "Өтті"),
        ("TC-13", "Авторизация валидациясы (дұрыс тіркелу деректері)", "Тест ортасы іске қосылды", "mode:'register', email:'user@example.com', password:'password1', confirm:'password1'", "1. validateAuthInput() шақыру.", "Бос жол '' (қате жоқ)", "''", "Өтті"),
        ("TC-14", "Авторизация валидациясы (бос орын құпиясөз, қате email)", "Тест ортасы іске қосылды", "password:'      ', email:'bad-email', confirm сәйкес емес", "1. validateAuthInput() шақыру.", "Қазақша ескерту мәтіні қайтарылады", "Тиісті ескерту қайтарылды", "Өтті"),
        ("TC-15", "JSON импорт және PWA оффлайн қорғанысы (sw.js)", "Тест ортасы және sw.js бар", "scenes:[null, 123], PRECACHE_URLS (6 файл)", "1. validateImportedProject() шақыру. 2. sw.js пен активтерді тексеру.", "Жарамсыз JSON қабылданбайды; барлық 6 актив бар, 503 Offline бар", "Барлық тексерістер сәтті өтті", "Өтті"),
    ]

    for tc in test_cases:
        rows = [
            ["Тест нөмірі", tc[0]],
            ["Тексерілетін функция", tc[1]],
            ["Алдын ала шарт", tc[2]],
            ["Кіріс деректері", tc[3]],
            ["Орындау қадамдары", tc[4]],
            ["Күтілетін нәтиже", tc[5]],
            ["Нақты нәтиже", tc[6]],
            ["Мәртебесі", tc[7]],
        ]
        add_styled_table(doc, ["Өріс", "Мазмұны"], rows, col_widths=[1.9, 4.8], header_bg="DBEAFE")

    # 3-тапсырма
    add_heading_para(doc, "3-тапсырма. Функционалдық тестілеуді орындау", size=13, bold=True, space_before=8)
    add_body_para(
        doc,
        "Жоба таза күйден іске қосылып, барлық 15 тест жағдайы және 20 автоматты модульдік/интеграциялық тест орындалды.",
    )

    results_rows = [[tc[0], tc[1].split(" (")[0], tc[5], tc[6], tc[7]] for tc in test_cases]
    add_styled_table(
        doc,
        ["Тест нөмірі", "Функция", "Күтілетін нәтиже", "Нақты нәтиже", "Мәртебесі"],
        results_rows,
        col_widths=[0.8, 1.5, 1.8, 1.8, 0.8],
    )

    add_body_para(doc, "Автоматты тест үлгісі (Node.js node:test — functions/test/helpers.test.js):", bold=True, space_after=3)
    code_p = doc.add_paragraph()
    code_p.paragraph_format.space_after = Pt(6)
    code_run = code_p.add_run(
        "test('isAllowedProxyUrl allows Pixabay & Vimeo CDN URLs and rejects SSRF/disallowed hosts', () => {\n"
        "  assert.equal(isAllowedProxyUrl('https://cdn.pixabay.com/photo/2024/01/01/test.jpg'), true);\n"
        "  assert.equal(isAllowedProxyUrl('http://169.254.169.254/latest/meta-data/'), false);\n"
        "});\n"
        "// Іске қосу: npm.cmd run check && npm.cmd test  ->  20/20 тест сәтті өтті (exit code 0)."
    )
    style_run(code_run, size=9, font_name="Consolas", color=(30, 41, 59))

    # 4-тапсырма
    add_heading_para(doc, "4-тапсырма. Қателерді тіркеу және түзету", size=13, bold=True, space_before=8)
    add_body_para(doc, "Қате маңыздылығының деңгейлері:", bold=True, space_after=3)
    sev_rows = [
        ["Сыни", "Жоба тоқтап қалады, қауіпсіздік бұзылады немесе деректер жоғалады", "SSRF/XSS шабуылы, сақтау кезінде деректер бүлінуі"],
        ["Жоғары", "Негізгі функция дұрыс жұмыс істемейді", "0 мәнінің жоғалуы, NaN таймкод, оффлайн құлау"],
        ["Орташа", "Қосымша функция немесе валидация әлсіздігі", "Бос орыннан тұратын құпиясөзді өткізу"],
        ["Төмен", "Сыртқы көрініс немесе мәтіндегі кемшілік", "Батырма атауында емле қатесі"],
    ]
    add_styled_table(doc, ["Деңгей", "Сипаттамасы", "Мысал"], sev_rows, col_widths=[1.0, 2.8, 2.9])

    add_body_para(doc, "Қателер журналы (барлық сыни, жоғары және орташа қателер түзетілді):", bold=True, space_after=3)
    bug_rows = [
        ["BUG-01", "normalizeYouTubeUrl кез келген URL-ді fetch()-ке жіберген (SSRF)", "input='http://169.254.169.254/'", "Сыни", "functions/index.js хост тексерісі жоқ", "ALLOWED_YOUTUBE_HOSTS тексерісі қосылды", "Түзетілді"],
        ["BUG-02", "apiAi prompt типі мен ұзындығын тексермеген", "prompt={a:1} немесе >4000 таңба", "Жоғары", "functions/index.js тип тексерілмеген", "validateAiPrompt() енгізілді", "Түзетілді"],
        ["BUG-03", "showToast HTML-ді экранизацияламай қосқан (XSS)", "showToast('<img onerror=...>')", "Сыни", "public/index.html showToast()", "escapeHtml(msg) қолданылды", "Түзетілді"],
        ["BUG-04", "sanitizeProjectForStorage 0 мәнін жоғалтқан және лимитсіз болған", "bgBrightness=0 немесе 120 сахна", "Жоғары", "public/index.html || операторы", "clampNum және Firestore лимиттері қосылды", "Түзетілді"],
        ["BUG-05", "fmtSrt/syncElapsed/dataUrlBytes NaN және шектен асу қатесі", "syncElapsed(99), fmtSrt(NaN)", "Жоғары", "public/index.html шекара тексерісі жоқ", "Number.isFinite және try/catch қосылды", "Түзетілді"],
        ["BUG-06", "sw.js оффлайн навигацияда undefined қайтарған", "Оффлайн режимде '/' ашу", "Жоғары", "public/sw.js fetch() fallback жоқ", "503 Offline Response қосылды", "Түзетілді"],
        ["BUG-07", "validateAuthInput тек бос орынды құпиясөзді өткізген", "password='      '", "Орташа", "public/index.html !pw.trim() жоқ", "!pw.trim() тексерісі қосылды", "Түзетілді"],
        ["BUG-08", "JSON импортында scenes элементтері мен файл өлшемі тексерілмеген", "scenes:[null,123] немесе үлкен файл", "Жоғары", "public/index.html #saved-import-input", "validateImportedProject және 5 МБ шегі", "Түзетілді"],
        ["BUG-09", "apiMedia проксиінде өлшем мен таймаут шектелмеген", "Өте үлкен файлды проксилеу", "Жоғары", "functions/index.js шексіз arrayBuffer()", "25 МБ шегі (isWithinProxySizeLimit) + 15с timeout", "Түзетілді"],
    ]
    add_styled_table(
        doc,
        ["№", "Қате сипаттамасы", "Қайталау қадамдары", "Маңыздылығы", "Себебі", "Түзету", "Мәртебесі"],
        bug_rows,
        col_widths=[0.6, 1.3, 1.0, 0.7, 1.1, 1.2, 0.8],
    )

    # 5-тапсырма
    add_heading_para(doc, "5-тапсырма. Қайта тестілеу және қорытынды", size=13, bold=True, space_before=8)
    add_body_para(
        doc,
        "Түзетулерден кейін барлық 20 автоматты тест (10 backend + 10 frontend/PWA) және 15 функционалдық сценарий қайта тексеріліп, регрессия табылмады.",
    )

    summary_rows = [
        ["Барлық тест жағдайлары", "15 сценарий + 20 автоматты тест (барлығы 35 тексеріс)"],
        ["Өткен тесттер", "15 / 15 сценарий, 20 / 20 автоматты тест"],
        ["Өтпеген тесттер", "0"],
        ["Табылған қателер", "9 (BUG-01 – BUG-09)"],
        ["Түзетілген қателер", "9"],
        ["Түзетілмеген қателер (себебімен)", "0 (барлық сыни, жоғары және орташа қателер түзетілді)"],
    ]
    add_styled_table(doc, ["Көрсеткіш", "Саны"], summary_rows, col_widths=[3.2, 3.5])

    add_heading_para(doc, "Бағалау критерийлері бойынша өзін-өзі тексеру", size=12, bold=True, space_before=6)
    crit_rows = [
        ["1", "Тест жоспарын құру", "10 / 10"],
        ["2", "Тест жағдайларын жазу (кемінде 10, бізде 15)", "15 / 15"],
        ["3", "Функционалдық тестілеуді орындау және нәтижелерді тіркеу", "15 / 15"],
        ["4", "Шекті және қате деректермен тестілеу", "15 / 15"],
        ["5", "Қателерді тіркеу және түзету", "15 / 15"],
        ["6", "Қайта тестілеу және қорытынды", "15 / 15"],
        ["7", "Орындалған жұмысты түсіндіру", "15 / 15"],
        ["", "Барлығы", "100 / 100"],
    ]
    add_styled_table(doc, ["№", "Бағалау критерийі", "Балл"], crit_rows, col_widths=[0.5, 4.7, 1.5])

    add_heading_para(doc, "Үй тапсырмасы (техникалық талдау)", size=12, bold=True, space_before=6)
    add_body_para(doc, "1. Баяу/ресурс көп қажет ететін бөліктер: renderRealVideo() (Canvas + MediaRecorder MP4 рендерингі) және apiMedia проксиі (256MiB жад ішінде буферлеу).", space_after=3)
    add_body_para(doc, "2. Рефакторингке ұсыныс: public/index.html (~9900 жол) файлын бөлек модульдерге (styles.css, editor.js, export.js) бөлу; backend көмекшілері functions/lib/helpers.js файлына сәтті шығарылды.", space_after=3)
    add_body_para(doc, "3. Техникалық есеп бөлімдері: Кіріспе және архитектура, Функциялар сипаттамасы, Қауіпсіздік (firestore.rules, SSRF/XSS), Тестілеу жоспары, Қателер журналы және Автоматты тест нәтижелері (README.md ішінде құжатталды).", space_after=3)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(OUT_PATH))
    print(f"Generated: {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    build_doc()
