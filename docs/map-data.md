# 한반도 주변 지도에 자료 올리기

해안선은 기존 한반도 상세 프리셋을 쓴다. 자료를 작성할 때 경도와 위도를 이 순서로 적는다. 여러 경계가 같은 지점에서 만나면 좌표를 한 번 정의하고 이름을 참조한다. 작성한 위치는 시험지 원본과 대조한다.

```json
{
  "anchors": { "P": [130.5, 37.2] },
  "features": [
    {
      "type": "area",
      "coordinates": [[[128, 34], [134, 34], [134, 40], [128, 40]]],
      "clip": "sea",
      "k": 30,
      "legend": "해역 범위"
    },
    {
      "type": "line",
      "coordinates": [[128, 36.9], "P", [135, 38.4]],
      "clip": "sea",
      "dashed": true,
      "legend": "등시선"
    },
    { "type": "point", "coordinates": "P", "label": "P", "legend": "관측점" }
  ]
}
```

`clip`에 `land` 또는 `sea`를 지정하면 해당 위치에서 형상이 해안선을 따라 잘린다. 생략하면 지도 틀이 경계다. 면의 첫 고리는 바깥 테두리이고 이후 고리는 구멍이다. `k`는 면의 회색 농도다. 선의 인쇄 규격은 0.3pt이며 파선은 대시 2pt, 간격 1pt를 쓴다. 선·영역에 문자도 넣으려면 `labelAt`에 좌표를 준다.

Illustrator 배치 스크립트에서는 `$.global.illuMapDataJob = { data: 자료, options: { width: 65, height: 58, zoom: 21, longitude: 127.7, latitude: 37.3 } }`를 설정하고 `한반도 주변 지도.jsx`를 실행한다. 활성 레이어에 생성된 그룹은 `$.global.illuMapDataResult`로 받는다. 필요한 경우 `origin`에 대지 위 배치 중심을 포인트 좌표로 지정한다. 웹에서는 한반도 주변 지도 도구의 지도 자료 입력란에 같은 JSON을 붙여 넣을 수 있다.
