const { configure } = require('@testing-library/react-native');

// 파일의 첫 화면은 모듈을 불러오느라 느려서, 바쁜 컴퓨터에서는 기본 대기 1초를 넘기기도 한다.
configure({ asyncUtilTimeout: 5000 });

// 테스트에서는 아이콘 글꼴을 불러올 수 없다. 그림은 장식이고, 이름은 누르는 단추가 갖는다.
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
