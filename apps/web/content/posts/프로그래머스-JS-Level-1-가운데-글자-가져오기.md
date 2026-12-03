---
title: "[프로그래머스 JS] Level 1. 가운데 글자 가져오기"
slug: "프로그래머스-JS-Level-1-가운데-글자-가져오기"
date: "2022-09-28T06:03:44.063Z"
updated: "2026-10-22T00:50:33.655Z"
category: "개발"
series: "Coding Test"
tags: ["JavaScript","알고리즘","코딩테스트","프로그래머스"]
thumbnail: null
source: "velog"
source_url: "https://velog.io/@buddle6091/프로그래머스-JS-Level-1.-가운데-글자-가져오기"
source_id: "73d4b848-3a0f-4bf9-9172-cbd0390f690d"
---

>풀이과정은 항상 주석으로 남깁니다~
>> 출처 : https://school.programmers.co.kr/learn/courses/30/lessons/12903

#### ❓ 문제설명

![](/blog/img/7e5af3462c829d12.png)


---

#### 문제
```javascript
function solution(s) {
    var answer = '';
    return answer;
}
```
---
```
💡 앞에서 짝수 홀수 나눴던 문제처럼 위 문제 또한, 문자열의 길이가 짝수인지 홀수 판별하여 짝수면 
가운데의 앞에서 부터 2글자, 홀수이면 가운데 한 글자만 substr로 추출 
```
---
#### ✨ 풀이 방법
```javascript
function solution(s) {
  // Math.floor 를 이용하여 소수값을 높은 수로 바꾸고 그 자리에서 가운데인 1글자를 반환, 짝수는 2로 나누고 1뺀 길이에서 2글자를 반환
     return s.length % 2 == 0 ? s.substr(s.length / 2 - 1, 2) : s.substr(Math.floor(s.length / 2), 1);
}
```
