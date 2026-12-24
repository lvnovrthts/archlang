// #111 정의서 칸 ↔ IFC 4.3 엔티티·속성 대응표 v0. 시험 장면이 쓰는 정의서 8개(벽, 개구부, 문, 실, 슬래브, 레벨, 격자, 축)와 기록.
// 한 행 = [정의서, 칸, 갈래, IFC 자리, v0 파일이 내나, 까닭]. 갈래:
//   속성 = IFC 엔터티의 직접 속성 / 형상 = 배치·표현(돌출 몸체, 축 곡선) / 표준집합 = buildingSMART Pset·Qto / 관계 = IfcRel*
//   우리집합 = 표준 칸이 없어 Archlang_Element 에 실음 / 기록만 = Archlang_ActionLog(원본)로만 감 / 안냄 = 내지 않음
// "빠진 칸" = 우리집합 + 기록만 + 안냄. 빠진 칸은 까닭을 반드시 적는다(테스트가 지킨다).
export const CATS = ['속성', '형상', '표준집합', '관계', '우리집합', '기록만', '안냄'];
export const MISSING = new Set(['우리집합', '기록만', '안냄']);
const R = (el, field, how, ifc, out, why = '') => ({ el, field, how, ifc, out, why });

export const MAPPING = [
  // 벽 EL-IfcWall-wall
  R('벽', 'ends (좌표)', '형상', 'ObjectPlacement 원점 + Axis(Curve2D) IfcPolyline 끝', true),
  R('벽', 'ends (축 교점·{ref, d})', '우리집합', 'Archlang_Element.Ends, EndsSpec', true, 'IFC 는 벽 끝을 격자 교점에 묶는 칸이 없다. IfcGridPlacement 는 배치 원점 하나만 격자에 두고, IfcRelPositions 는 위치를 정하지 않는다'),
  R('벽', 'geom line', '형상', 'Axis IfcPolyline 두 점', true),
  R('벽', 'geom arc{mid}', '형상', 'IfcIndexedPolyCurve + IfcArcIndex(둘째 점 = 호 가운데)', false),
  R('벽', 'mid_rule', '기록만', 'Archlang_ActionLog', true, '편집 규칙이라 결과 형상에 흔적이 없다. 기록을 다시 펼칠 때만 쓴다'),
  R('벽', 'thickness', '형상', '몸체 윤곽 폭 + Qto_WallBaseQuantities.Width', true),
  R('벽', 'height (파생)', '형상', 'IfcExtrudedAreaSolid.Depth + Qto_WallBaseQuantities.Height', true),
  R('벽', 'top_ref (파생)', '안냄', '(가까운 것: Pset_WallCommon.ExtendToStructure)', false, '파생값이다. 결과 높이는 형상으로 나가고, 무엇에 맞췄는지 적을 IFC 칸은 참·거짓 하나뿐이다. 이 장면에는 위 레벨이 없다'),
  R('벽', 'top_offset, base_offset', '형상', '배치 z, 돌출 깊이', true),
  R('벽', 'material_group', '관계', 'IfcRelAssociatesMaterial → IfcMaterial.Category', false),
  R('벽', 'priority', '우리집합', '(층이 있으면 IfcMaterialLayer.Priority)', false, '벽체 층 구성이 범위 밖이라 재료층이 없고, 요소 하나짜리 우선순위 칸은 IFC 에 없다'),
  R('벽', 'justification, offset', '우리집합', '(층이 있으면 IfcMaterialLayerSetUsage.OffsetFromReferenceLine)', false, '"<실 이름> 쪽 면" 이라는 실 기준 표기는 IFC 에 없다. 결과 위치는 몸체 윤곽에 나간다'),
  R('벽', 'kind', '속성', 'IfcWall.PredefinedType', true),
  R('벽', 'is_external, load_bearing', '표준집합', 'Pset_WallCommon.IsExternal, LoadBearing', false),
  R('벽', '맞댐(접합)', '관계', 'IfcRelConnectsPathElements', false),
  R('벽', '뚫기', '관계', 'IfcRelVoidsElement', true),
  R('벽', '경계', '관계', 'IfcRelSpaceBoundary', true),
  R('벽', '포함', '관계', 'IfcRelContainedInSpatialStructure', true),
  // 개구부 EL-IfcOpeningElement-opening
  R('개구부', 'host', '관계', 'IfcRelVoidsElement', true),
  R('개구부', 's (좌표)', '형상', 'ObjectPlacement(숙주 벽 배치에 상대) x', true),
  R('개구부', 's_from, s (잰 꼭짓점)', '우리집합', 'Archlang_Element.SFrom, S', true, 'IFC 배치는 벽 국소 원점에서 잰 좌표만 든다. 어느 끝에서 잰 값인지(축 교점 기준)는 남지 않는다'),
  R('개구부', 'width, height', '형상', '몸체 윤곽 + Qto_OpeningElementBaseQuantities.Width, Height', true),
  R('개구부', 'sill', '형상', '배치 z', true),
  R('개구부', 'shape', '형상', '윤곽 모양(사각 = 네 점 폴리라인)', true),
  R('개구부', 'depth', '형상', '돌출 깊이 + Qto Depth', true),
  R('개구부', 'jamb (파생)', '안냄', '-', false, '직선 벽에서는 평행과 방사가 같다. 곡선 벽 잼은 v0 범위 밖'),
  R('개구부', 'edges (슬래브 개구부)', '형상', '수직 돌출 윤곽', false),
  R('개구부', 'filled (파생)', '관계', 'IfcRelFillsElement(HasFillings)', true),
  R('개구부', 'kind', '속성', 'IfcOpeningElement.PredefinedType = OPENING', true),
  // 문 EL-IfcDoor-door
  R('문', 'host_opening', '관계', 'IfcRelFillsElement', true),
  R('문', 'width, height', '속성', 'IfcDoor.OverallWidth, OverallHeight + Qto_DoorBaseQuantities', true),
  R('문', 'operation, hand', '속성', 'IfcDoor.OperationType(SINGLE_SWING_LEFT 등)', true),
  R('문', 'swing (파생)', '형상', '문 국소 배치 +Y 방향', true),
  R('문', 'swing_override', '우리집합', 'Archlang_Element.Swing', false, '사람이 덮어쓴 값인지 파생값인지 IFC 배치만으로는 구별되지 않는다'),
  R('문', 'egress_required', '표준집합', 'Pset_DoorCommon.FireExit(국가 법규의 피난 출구)', false),
  R('문', 'pivot', '우리집합', 'Archlang_Element', false, '경첩 축이 벽 두께 어디에 있는지 적는 문 속성이 이번에 본 범위에 없다(추정)'),
  R('문', 'open_angle', '안냄', '-', false, '그림용 값이다. 뷰 규칙이 정하고 모델 상태가 아니다'),
  R('문', 'threshold', '표준집합', '(추정) 문 틀 속성 ThresholdThickness', false),
  R('문', 'frame_depth, frame_position', '표준집합', '(추정) 문 틀 속성 LiningDepth, LiningOffset', false),
  // 실 EL-IfcSpace-space
  R('실', 'id', '속성', 'IfcSpace.Name(+ GlobalId 는 ID 에서 결정적으로 만듦)', true),
  R('실', 'ref_point', '우리집합', 'Archlang_Element.RefPoint', true, '이름 닻(어느 face 에 이름을 붙이나)이다. IFC 실 배치 원점과 뜻이 다르다'),
  R('실', 'parents', '우리집합', 'Archlang_Element.Parents', true, 'IFC 에 "어느 실을 쪼개 생겼나" 칸이 없다. IfcRelAggregates 는 전체-부분이다(ADR-0012)'),
  R('실', 'level', '관계', 'IfcRelAggregates(층 → 실) + Archlang_Element.Level', true),
  R('실', 'container (파생)', '관계', 'IfcRelAggregates(층 → 실)', true),
  R('실', 'outline (축 윤곽, 파생)', '형상', 'Body SweptSolid 윤곽(v0 은 축 윤곽)', true),
  R('실', 'name', '속성', 'IfcSpace.LongName', true),
  R('실', 'kind', '속성', 'IfcSpace.PredefinedType = SPACE', true),
  R('실', 'use', '우리집합', 'Archlang_Element', false, '거실·비거실·복도처럼 법령 판단에 쓰는 표지를 담을 표준 칸을 이번에 찾지 못했다(추정)'),
  R('실', 'stair_grade', '우리집합', 'Archlang_Element', false, '직통·피난·특별피난 등급은 국내 법령 분류라 IFC 열거에 없다(추정)'),
  R('실', 'labels', '우리집합', 'Archlang_Element.Labels', true, '라벨은 액션이 붙인 우리 표지다(ADR-0012)'),
  R('실', 'frame', '안냄', '-', false, '칸 자체가 미정이다(D-005 방향)'),
  R('실', 'boundaries (파생)', '관계', 'IfcRelSpaceBoundary(PHYSICAL/VIRTUAL, INTERNAL/EXTERNAL)', true),
  R('실', 'net_outline (파생)', '안냄', '(수량만: Qto_SpaceBaseQuantities.NetFloorArea)', false, '파생값이다. v0 은 몸체를 축 윤곽으로 내고 안목 윤곽 형상은 내지 않는다(결정 요청 D-173)'),
  R('실', 'bottom, top, height (파생)', '형상', '배치 z, 돌출 깊이 + Qto Height', true),
  R('실', 'area (축·안목)', '표준집합', 'Qto_SpaceBaseQuantities.GrossFloorArea, NetFloorArea + Archlang_Element.AxisArea', true),
  R('실', 'adjacent (파생)', '안냄', '-', false, '경계 관계에서 다시 계산된다'),
  // 슬래브 EL-IfcSlab-slab
  R('슬래브', 'id', '속성', 'IfcSlab.Name, Tag', true),
  R('슬래브', 'level', '관계', 'IfcRelContainedInSpatialStructure + Archlang_Element.Level', true),
  R('슬래브', 'outline.base', '우리집합', 'Archlang_Element.OutlineBase', true, '"받침 열에서 d 만큼" 이라는 규칙 원본은 IFC 에 없다. 결과 윤곽만 형상으로 나간다'),
  R('슬래브', 'outline.adds', '우리집합', 'Archlang_Element', false, '덧붙임 영역의 원본 규칙(ref, d, interp, span)은 IFC 에 없다. 이 장면에는 없다'),
  R('슬래브', 'outline.points (파생)', '형상', 'Body SweptSolid 윤곽', true),
  R('슬래브', 'cuts (파생)', '관계', 'IfcRelVoidsElement(HasOpenings)', false),
  R('슬래브', 'strip_cleanup', '안냄', '-', false, '계산 규칙이다. 결과 윤곽에 이미 들어 있다'),
  R('슬래브', 'joins (파생)', '형상', '윤곽의 구멍(IfcArbitraryProfileDefWithVoids)', false),
  R('슬래브', 'holes (파생)', '형상', 'IfcArbitraryProfileDefWithVoids.InnerCurves', false),
  R('슬래브', 'parts', '안냄', '-', false, '지판·주두 기하는 범위 밖이다'),
  R('슬래브', 'material_group', '관계', 'IfcRelAssociatesMaterial', false),
  R('슬래브', 'priority', '우리집합', 'Archlang_Element', false, '벽과 같다(층 구성 범위 밖)'),
  R('슬래브', 'thickness', '형상', '돌출 깊이 + Qto_SlabBaseQuantities.Width', true),
  R('슬래브', 'top_offset', '형상', '배치 z(윗면 = 레벨)', true),
  R('슬래브', 'kind', '속성', 'IfcSlab.PredefinedType = FLOOR', true),
  R('슬래브', 'top, bottom (파생)', '형상', '배치 z + 깊이', true),
  // 레벨 EL-X-level
  R('레벨', 'id, name', '속성', 'IfcBuildingStorey.Name', true),
  R('레벨', 'elevation', '속성', 'IfcBuildingStorey.Elevation', true),
  R('레벨', 'datum', '표준집합', 'Pset_BuildingStoreyCommon.ElevationOfSSLRelative / FFLRelative', false),
  R('레벨', 'kind (FL/GL)', '우리집합', 'Archlang_Element', false, 'GL 레벨은 층을 참조하지 않는데, IFC 의 높이 값은 층(IfcBuildingStorey)에만 있다'),
  R('레벨', 'entrance, step', '우리집합', 'Archlang_Element', false, 'GL 과 같은 까닭. 주출입 문턱 단차를 적는 층 칸이 없다'),
  R('레벨', 'site_datum (파생)', '속성', 'IfcSite.RefElevation', false),
  R('레벨', 'above, storey_height (파생)', '안냄', '(수량: Qto_BuildingStoreyBaseQuantities.GrossHeight)', false, '높이 순서에서 다시 계산된다. 이 장면은 레벨이 하나다'),
  // 격자 EL-X-grid
  R('격자', 'id, name', '속성', 'IfcGrid.Name', true),
  R('격자', 'kind', '속성', 'IfcGrid.PredefinedType = RECTANGULAR', true),
  R('격자', 'origin, rotation, frame', '형상', 'IfcGrid.ObjectPlacement', true),
  R('격자', 'u_axes, v_axes', '속성', 'IfcGrid.UAxes, VAxes(IfcGridAxis 목록)', true),
  R('격자', 'bays (파생)', '안냄', '-', false, '축 위치의 차로 다시 계산된다'),
  R('격자', 'tag_scheme', '안냄', '-', false, '태그 값(1, 2, 3 / A, B)에 이미 드러난다'),
  R('격자', 'extent', '형상', 'IfcGridAxis.AxisCurve 길이', true),
  // 축 EL-X-axis
  R('축', 'id', '우리집합', 'Archlang_Element.Axes(격자에 실음)', true, 'IfcGridAxis 는 IfcRoot 하위형이 아니라 GlobalId 가 없다(속성은 AxisTag, AxisCurve, SameSense 셋)'),
  R('축', 'tag', '속성', 'IfcGridAxis.AxisTag', true),
  R('축', 'curve', '속성', 'IfcGridAxis.AxisCurve(2D 폴리라인)', true),
  R('축', 'kind (격자·대칭·정렬)', '우리집합', 'Archlang_Element', false, 'IFC 축은 격자의 U·V·W 축 중 하나여야 해서 대칭축·정렬축 같은 단독 축을 담을 자리가 없다'),
  R('축', 'parent', '속성', 'IfcGrid.UAxes / VAxes 소속', true),
  R('축', 'frame, extent', '형상', '격자 배치, 축 곡선 길이', true),
  // 기록(ADR-0040, 0042, 0047, 0053)
  R('기록', '액션 기록(원본)', '기록만', 'IfcProject 의 Archlang_ActionLog(한 줄 = IfcText 하나, JSON)', true, 'IFC 에 액션·이력 엔터티가 없다. IfcOwnerHistory 는 요소마다 마지막 변경 하나만 적는다'),
  R('기록', '요소를 만든·건드린 기록 번호', '우리집합', 'Archlang_Element.CreatedBy, TouchedBy', true, '요소 → 기록 줄 역참조는 IFC 칸이 없다'),
  R('기록', '설정(tol, 기본 두께)', '기록만', 'Archlang_ActionLog 첫 줄(+ 문맥 Precision 은 별개)', true, 'IFC 문맥의 Precision 은 형상 비교 허용치이고, 우리 tol 은 맞춤 허용치다. 뜻이 달라 옮기지 않는다'),
  R('기록', '형식 기록(형식 + 범위 + 문장)', '기록만', 'Archlang_ActionLog(+ 범위는 IfcZone, ADR-0042)', false, 'IFC 에 형식(유형) 기록 칸이 없다. 이 장면에는 형식 기록이 없다'),
  R('기록', '판·지문(스냅숏)', '우리집합', 'IfcProject 의 Archlang_Export(LogSha256, Exporter)', true, '이 파일이 어느 기록에서 나온 캐시인지 적는 표준 칸이 없다'),
  R('기록', 'IfcOwnerHistory', '안냄', 'IfcRoot.OwnerHistory = $', false, 'IFC4X3_ADD2 에서 선택 칸이다. 기록에서 파생할 수 있으나 v0 은 비운다(결정 요청 D-174)'),
];

export function coverage(rows = MAPPING) {
  const els = [...new Set(rows.map((r) => r.el))];
  return els.map((el) => {
    const rs = rows.filter((r) => r.el === el);
    return { el, total: rs.length, ...Object.fromEntries(CATS.map((c) => [c, rs.filter((r) => r.how === c).length])), out: rs.filter((r) => r.out).length };
  });
}
