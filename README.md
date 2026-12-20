# Effect Studio

https://mt0gn.github.io/effect-studio/

브라우저에서 사진을 열거나 붙여 넣고, 효과와 십자선을 조정한 뒤 PNG로 저장합니다. 사진은 서버에 전송되지 않습니다. 미리보기는 긴 변 최대 1400px이며 저장할 때 원본 크기로 다시 처리합니다.

## 효과 추가

effects.js 배열에 새 객체를 추가하면 미리보기와 선택 버튼이 자동으로 생성됩니다.

```js
{name:'Amber', low:[30,10,5], high:[255,202,110], values:[38,42,30,48], cross:true}
```

low와 high는 어두운 부분과 밝은 부분의 RGB 값입니다. values에는 노출, 대비, 빛 번짐, 필름 입자를 순서대로 0~100 사이로 지정합니다. cross는 십자선의 기본 표시 여부입니다. 다른 방식의 픽셀 연산은 app.js의 filter 함수를 수정하세요.

별도 빌드 없이 index.html을 열어 실행할 수 있습니다. sample.js에는 AI로 생성한 예시 사진이 포함되어 있습니다.
