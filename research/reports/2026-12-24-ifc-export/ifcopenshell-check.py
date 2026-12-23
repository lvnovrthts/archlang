# #111 선택 검사: IfcOpenShell 로 scene-e3c.ifc 를 열어 스키마 검사, 엔터티 수, 형상 부피를 센다.
# 저장소의 의존성이 아니다. 시험한 판: ifcopenshell 0.9.0.post1 (scratch 폴더에 pip --target 으로 설치).
# 실행: PYTHONPATH=<ifcopenshell 설치 폴더> python3 -I ifcopenshell-check.py scene-e3c.ifc > ifcopenshell-check.json
import json, logging, sys
import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom, ifcopenshell.util.shape, ifcopenshell.util.element

path = sys.argv[1]
f = ifcopenshell.open(path)
out = {"ifcopenshell": ifcopenshell.version, "schema": f.schema_identifier if hasattr(f, "schema_identifier") else f.schema}

class H(logging.Handler):
    def __init__(self):
        super().__init__(); self.msgs = []
    def emit(self, r):
        self.msgs.append(str(r.getMessage())[:300])

def run(express):
    lg = logging.getLogger("v%s" % express); lg.propagate = False
    h = H(); lg.addHandler(h); lg.setLevel(logging.DEBUG)
    ifcopenshell.validate.validate(f, lg, express_rules=express)
    return h.msgs

out["schemaErrors"] = run(False)
try:
    out["expressRuleErrors"] = run(True)
except Exception as e:  # express 규칙 검사는 판에 따라 없을 수 있다
    out["expressRuleErrors"] = ["실행 실패: %s" % e]

types = ["IfcWall", "IfcVirtualElement", "IfcOpeningElement", "IfcDoor", "IfcSpace", "IfcSlab", "IfcGrid", "IfcGridAxis",
         "IfcBuildingStorey", "IfcRelVoidsElement", "IfcRelFillsElement", "IfcRelSpaceBoundary", "IfcPropertySet"]
out["counts"] = {t: len(f.by_type(t)) for t in types}
out["entities"] = len(list(f))

s = ifcopenshell.geom.settings()
vol = {}
for t in ["IfcWall", "IfcSlab", "IfcSpace", "IfcDoor"]:
    for e in f.by_type(t):
        try:
            sh = ifcopenshell.geom.create_shape(s, e)
            vol[e.Name] = round(ifcopenshell.util.shape.get_volume(sh.geometry), 4)
        except Exception as ex:
            vol[e.Name] = "형상 실패: %s" % ex
out["volumes"] = vol
proj = f.by_type("IfcProject")[0]
ps = ifcopenshell.util.element.get_psets(proj)
out["actionLogLines"] = len([k for k in ps.get("Archlang_ActionLog", {}) if k != "id"])
out["spaceLongNames"] = {e.Name: e.LongName for e in f.by_type("IfcSpace")}
print(json.dumps(out, ensure_ascii=False, indent=1))
