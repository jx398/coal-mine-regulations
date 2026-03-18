-- 删除旧的知识库相关菜单（如有）
DELETE FROM menus WHERE id IN (700,701,702,703,704,705,706,707,708,709,710,711,712);

-- 新增知识库一级菜单
INSERT OR REPLACE INTO menus(id,parentId,title,path,rank) VALUES(700,0,'煤矿安全知识库','/knowledge',5);

-- 知识库二级菜单
INSERT OR REPLACE INTO menus(id,parentId,title,path,rank) VALUES(701,700,'煤矿法律法规','/knowledge/regulations',10);
INSERT OR REPLACE INTO menus(id,parentId,title,path,rank) VALUES(705,700,'书籍（PDF）','/knowledge/books',20);
INSERT OR REPLACE INTO menus(id,parentId,title,path,rank) VALUES(706,700,'课件','/knowledge/courseware',30);
INSERT OR REPLACE INTO menus(id,parentId,title,path,rank) VALUES(707,700,'视频','/knowledge/videos',40);
INSERT OR REPLACE INTO menus(id,parentId,title,path,rank) VALUES(708,700,'音频','/knowledge/audios',50);

-- 法律法规三级菜单
INSERT OR REPLACE INTO menus(id,parentId,title,path,rank) VALUES(702,701,'全部法规','/knowledge/regulations/list',10);
INSERT OR REPLACE INTO menus(id,parentId,title,path,rank) VALUES(703,701,'分类浏览','/knowledge/regulations/browse',20);

-- 法规智能问答移到知识库下
UPDATE menus SET parentId=700,rank=60 WHERE id=602;
