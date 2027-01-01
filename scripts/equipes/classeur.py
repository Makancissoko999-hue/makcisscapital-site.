"""La boîte à outils des classeurs : même allure, mêmes protections, mêmes contrôles pour chaque produit de l'Atelier.
Un nouveau produit = un fichier de recette (ses feuilles, ses calculs, ses trois langues) + un contrôleur qui refait tous les comptes à part. Modèle : stock.py et controle_stock.py."""
import os, re, shutil, subprocess, tempfile, zipfile
from xml.sax.saxutils import escape
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, Protection
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter as L
from openpyxl.utils.datetime import to_excel

NUIT, SAFRAN, PAPIER, SAISIE, GRIS = "15204B", "E0A100", "F5F6FA", "FFF8E1", "5B6384"
VERT, JAUNE, ROUGE, BLEU, NEUTRE = ("DDF3E4", "14532D"), ("FDEFC8", "7A5200"), ("F9D5D0", "8A1C10"), ("DCE6FB", "1E3A8A"), ("E5E7EB", "374151")
LANGUES = ("fr", "es", "en")

class Classeur:
    def __init__(self, lg, nom, feuilles, version):
        self.lg, self.nom, self.F, self.version, self.w = lg, nom, feuilles, version, Workbook()
        self.S = [self.w.active] + [self.w.create_sheet() for _ in feuilles[1:]]; self.sym = "£" if lg == "en" else "€"
        self.eur = '#,##0.00\\ "€"' if lg != "en" else '"£"#,##0.00'; self.ent = self.eur.replace(".00", ""); self.jour = "dd/mm/yyyy"
        for s, n in zip(self.S, feuilles):
            s.title = n; s.sheet_view.showGridLines = False; s.sheet_properties.tabColor = SAFRAN if n in feuilles[:2] else NUIT
            s.page_setup.orientation = "landscape"; s.page_setup.paperSize = 9; s.page_setup.fitToWidth = 1; s.page_setup.fitToHeight = 0; s.sheet_properties.pageSetUpPr.fitToPage = True
            s.page_margins.left = s.page_margins.right = .4; s.oddFooter.left.text = nom + " · makcisscapital.com"; s.oddFooter.right.text = "&P/&N"
    def q(self, n): return "'" + self.F[n] + "'!"
    def plage(self, n, k, a, b): return f"{self.q(n)}${k}${a}:${k}${b}"
    def tete(self, s, titre, aide, dern):
        for r in (1, 2, 3):
            for c in range(1, dern + 1): s.cell(r, c).fill = PatternFill("solid", fgColor=SAFRAN if r == 3 else NUIT)
        s.cell(1, 1, titre).font = Font(name="Calibri", size=20, bold=True, color="FFFFFF"); s.cell(2, 1, aide).font = Font(name="Calibri", size=11, color="C9CFEA")
        s.row_dimensions[1].height = 32; s.row_dimensions[2].height = 34; s.row_dimensions[3].height = 5
        s.merge_cells(start_row=2, start_column=1, end_row=2, end_column=dern); s.cell(2, 1).alignment = Alignment(wrap_text=True, vertical="top")
    def entetes(self, s, r, noms, droite=(), c0=1):
        for i, n in enumerate(noms):
            c = s.cell(r, c0 + i, n); c.font = Font(name="Calibri", size=11, bold=True, color=NUIT); c.fill = PatternFill("solid", fgColor="E3E7F4"); c.border = Border(bottom=Side(style="medium", color=NUIT))
            c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="right" if c0 + i in droite else "left", indent=0 if c0 + i in droite or c0 + i == 1 else 1)
        s.row_dimensions[r].height = 48
    def case(self, s, r, c, v=None, fmt=None, saisie=False, gras=False, texte=False):
        x = s.cell(r, c, v); x.font = Font(name="Calibri", size=12, bold=gras, color=NUIT if gras else "222222"); x.border = Border(bottom=Side(style="thin", color="D5D9E8"))
        if fmt: x.number_format = fmt
        if saisie: x.fill = PatternFill("solid", fgColor=SAISIE); x.protection = Protection(locked=False)
        if texte: x.alignment = Alignment(indent=1)
        return x
    def largeurs(self, s, l):
        for i, x in enumerate(l): s.column_dimensions[L(i + 1)].width = x
    def liste(self, s, plage, f, souple=False): d = DataValidation(type="list", formula1=f, allow_blank=True); d.showErrorMessage = not souple; s.add_data_validation(d); d.add(plage)
    def nombre(self, s, plage, mini, maxi, genre="decimal"): d = DataValidation(type=genre, operator="between", formula1=str(mini), formula2=str(maxi), allow_blank=True); d.showErrorMessage = True; s.add_data_validation(d); d.add(plage)
    def couleurs(self, s, plage, premiere, paires):
        for texte, (fond, encre) in paires: s.conditional_formatting.add(plage, FormulaRule(formula=[f'{premiere}="{texte}"'], fill=PatternFill("solid", bgColor=fond), font=Font(color=encre, bold=True)))
    def alerte(self, s, plage, formule): s.conditional_formatting.add(plage, FormulaRule(formula=[formule], font=Font(color="B42318", bold=True)))
    def chiffres(self, s, r, noms, vals, mini=False):
        for i, (n, (v, f)) in enumerate(zip(noms, vals)):
            c = s.cell(r, i + 1, n); c.font = Font(name="Calibri", size=11, color=GRIS); c.fill = PatternFill("solid", fgColor=PAPIER); c.alignment = Alignment(wrap_text=True, vertical="center")
            c = s.cell(r + 1, i + 1, v); c.number_format = f; c.font = Font(name="Calibri", size=22, bold=True, color=NUIT); c.fill = PatternFill("solid", fgColor=PAPIER); c.alignment = Alignment(horizontal="left")
        s.row_dimensions[r].height = 34; s.row_dimensions[r + 1].height = 36
    def titre(self, s, r, x): s.cell(r, 1, x).font = Font(name="Calibri", size=15, bold=True, color=NUIT); s.row_dimensions[r].height = 26
    def texte(self, s, r, c, x, taille=13, gras=False, encre="222222", haut=None, jusqua=None):
        k = s.cell(r, c, x); k.font = Font(name="Calibri", size=taille, bold=gras, color=encre); k.alignment = Alignment(wrap_text=True, vertical="top")
        if haut: s.row_dimensions[r].height = haut
        if jusqua: s.merge_cells(start_row=r, start_column=c, end_row=r, end_column=jusqua)
    def finir(self, chemin):
        for s in self.S: s.protection.sheet = True; s.protection.formatColumns = s.protection.formatRows = s.protection.sort = s.protection.autoFilter = False
        self.w.properties.title, self.w.properties.creator = self.nom, "MAKCISS CAPITAL"; self.w.calculation.fullCalcOnLoad = True; self.w.save(chemin)

def recalculer(chemin, d):
    """Un vrai tableur refait tous les calculs. LibreOffice chez les agents, Excel sur un PC Windows."""
    but = os.path.join(d, os.path.basename(chemin))
    if shutil.which("soffice"): subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", d, chemin], check=True, capture_output=True, timeout=240)
    else:
        ps = "$ErrorActionPreference='Stop';$x=New-Object -ComObject Excel.Application;$x.DisplayAlerts=$false;try{$w=$x.Workbooks.Open($env:MK_DE);$x.CalculateFull();$w.SaveAs($env:MK_A,51);$w.Close($false)}finally{$x.Quit()}"
        subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True, capture_output=True, timeout=240, env={**os.environ, "MK_DE": os.path.abspath(chemin).replace("/", "\\"), "MK_A": os.path.abspath(but).replace("/", "\\")})
    return load_workbook(but, data_only=True)

def figer(chemin):
    """Écrit les résultats déjà calculés dans le fichier : l'aperçu d'un téléphone, qui ne calcule pas, les montre aussi."""
    with tempfile.TemporaryDirectory() as d:
        w = recalculer(chemin, d); neuf = os.path.join(d, "neuf.xlsx")
        with zipfile.ZipFile(chemin) as a, zipfile.ZipFile(neuf, "w", zipfile.ZIP_DEFLATED) as b:
            for i in a.infolist():
                x = a.read(i.filename); m = re.fullmatch(r"xl/worksheets/sheet(\d+)\.xml", i.filename)
                if m:
                    s = w.worksheets[int(m[1]) - 1]
                    def mettre(k):
                        v = s[k[1]].value; at = re.sub(r' t="[^"]*"', "", k[2])
                        if isinstance(v, (int, float)): return f'<c r="{k[1]}"{at}>{k[3]}<v>{v!r}</v></c>'
                        if hasattr(v, "year"): return f'<c r="{k[1]}"{at}>{k[3]}<v>{to_excel(v)!r}</v></c>'
                        return f'<c r="{k[1]}"{at} t="str">{k[3]}<v>{escape(str(v or ""))}</v></c>'
                    x = re.sub(r'<c r="([A-Z]+\d+)"([^>]*)>(<f>.*?</f>)<v\s*/?>(?:</v>)?</c>', mettre, x.decode()).encode()
                b.writestr(i.filename, x)
        shutil.copy(neuf, chemin)
