-- 사진 읽기 사용량을 센다. 사진이나 주소는 남기지 않는다. 사람은 10분마다 바뀌는 뒤섞은 값으로만 구분한다.
CREATE TABLE IF NOT EXISTS used (name TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL);
