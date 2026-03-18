-- 修复知识库菜单的组件路径
-- 将通用的 KbResourceManage/KbResourceBrowse 替换为特定类型的组件

-- 书籍
UPDATE menus SET component='views/knowledge/books-manage' WHERE id=7051;
UPDATE menus SET component='views/knowledge/books-browse' WHERE id=7052;

-- 课件
UPDATE menus SET component='views/knowledge/courseware-manage' WHERE id=7061;
UPDATE menus SET component='views/knowledge/courseware-browse' WHERE id=7062;

-- 视频
UPDATE menus SET component='views/knowledge/videos-manage' WHERE id=7071;
UPDATE menus SET component='views/knowledge/videos-browse' WHERE id=7072;

-- 音频
UPDATE menus SET component='views/knowledge/audios-manage' WHERE id=7081;
UPDATE menus SET component='views/knowledge/audios-browse' WHERE id=7082;
