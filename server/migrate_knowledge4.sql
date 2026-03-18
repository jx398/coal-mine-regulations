-- 书籍表
CREATE TABLE IF NOT EXISTS kb_books (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  author      TEXT,
  category    TEXT,
  description TEXT,
  fileUrl     TEXT,
  fileName    TEXT,
  fileSize    INTEGER,
  coverUrl    TEXT,
  sort        INTEGER DEFAULT 0,
  status      INTEGER DEFAULT 1,
  createdBy   TEXT,
  createTime  INTEGER,
  updateTime  INTEGER
);

-- 课件表
CREATE TABLE IF NOT EXISTS kb_courseware (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  author      TEXT,
  category    TEXT,
  description TEXT,
  fileUrl     TEXT,
  fileName    TEXT,
  fileSize    INTEGER,
  coverUrl    TEXT,
  sort        INTEGER DEFAULT 0,
  status      INTEGER DEFAULT 1,
  createdBy   TEXT,
  createTime  INTEGER,
  updateTime  INTEGER
);

-- 视频表
CREATE TABLE IF NOT EXISTS kb_videos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  author      TEXT,
  category    TEXT,
  description TEXT,
  fileUrl     TEXT,
  fileName    TEXT,
  fileSize    INTEGER,
  duration    INTEGER,
  coverUrl    TEXT,
  sort        INTEGER DEFAULT 0,
  status      INTEGER DEFAULT 1,
  createdBy   TEXT,
  createTime  INTEGER,
  updateTime  INTEGER
);

-- 音频表
CREATE TABLE IF NOT EXISTS kb_audios (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  author      TEXT,
  category    TEXT,
  description TEXT,
  fileUrl     TEXT,
  fileName    TEXT,
  fileSize    INTEGER,
  duration    INTEGER,
  coverUrl    TEXT,
  sort        INTEGER DEFAULT 0,
  status      INTEGER DEFAULT 1,
  createdBy   TEXT,
  createTime  INTEGER,
  updateTime  INTEGER
);

-- 更新菜单：书籍/课件/视频/音频改为二级菜单，下面各有管理和浏览两个三级菜单
-- 先删除旧的占位菜单
DELETE FROM menus WHERE id IN (705,706,707,708);

-- 书籍二级菜单
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(705,700,'KnowledgeBooks','书籍（PDF）','/knowledge/books','','ri:file-pdf-2-line',20);
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7051,705,'KnowledgeBooksManage','书籍管理','/knowledge/books/manage','views/knowledge/books-manage','ri:file-pdf-2-line',10);
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7052,705,'KnowledgeBooksBrowse','书籍浏览','/knowledge/books/browse','views/knowledge/books-browse','ri:book-open-line',20);

-- 课件二级菜单
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(706,700,'KnowledgeCourseware','课件','/knowledge/courseware','','ri:slideshow-2-line',30);
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7061,706,'KnowledgeCoursewareManage','课件管理','/knowledge/courseware/manage','views/knowledge/courseware-manage','ri:slideshow-2-line',10);
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7062,706,'KnowledgeCoursewareBrowse','课件浏览','/knowledge/courseware/browse','views/knowledge/courseware-browse','ri:presentation-line',20);

-- 视频二级菜单
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(707,700,'KnowledgeVideos','视频','/knowledge/videos','','ri:video-line',40);
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7071,707,'KnowledgeVideosManage','视频管理','/knowledge/videos/manage','views/knowledge/videos-manage','ri:video-line',10);
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7072,707,'KnowledgeVideosBrowse','视频浏览','/knowledge/videos/browse','views/knowledge/videos-browse','ri:play-circle-line',20);

-- 音频二级菜单
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(708,700,'KnowledgeAudios','音频','/knowledge/audios','','ri:headphone-line',50);
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7081,708,'KnowledgeAudiosManage','音频管理','/knowledge/audios/manage','views/knowledge/audios-manage','ri:headphone-line',10);
INSERT OR REPLACE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7082,708,'KnowledgeAudiosBrowse','音频浏览','/knowledge/audios/browse','views/knowledge/audios-browse','ri:music-line',20);
