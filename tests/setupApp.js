const { configure } = require('@testing-library/react-native');

// 파일의 첫 화면은 모듈을 불러오느라 느려서, 바쁜 컴퓨터에서는 기본 대기 1초를 넘기기도 한다.
configure({ asyncUtilTimeout: 5000 });
