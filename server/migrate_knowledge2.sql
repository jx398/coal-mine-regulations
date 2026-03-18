-- 给知识库菜单设置 component
UPDATE menus SET component='LAYOUT' WHERE id=700;
UPDATE menus SET component='LAYOUT' WHERE id=701;
UPDATE menus SET component='views/regulations/index' WHERE id=702;
UPDATE menus SET component='views/knowledge/regulations-browse' WHERE id=703;
UPDATE menus SET component='views/knowledge/books' WHERE id=705;
UPDATE menus SET component='views/knowledge/courseware' WHERE id=706;
UPDATE menus SET component='views/knowledge/videos' WHERE id=707;
UPDATE menus SET component='views/knowledge/audios' WHERE id=708;

-- 法规智能问答已移到700下，同步showLink
UPDATE menus SET showLink=1 WHERE id=602;

-- 给知识库一级菜单设置图标
UPDATE menus SET icon='ri:book-shelf-line' WHERE id=700;
UPDATE menus SET icon='ri:government-line' WHERE id=701;
UPDATE menus SET icon='ri:chat-ai-line' WHERE id=602;
UPDATE menus SET icon='ri:file-pdf-2-line' WHERE id=705;
UPDATE menus SET icon='ri:slideshow-2-line' WHERE id=706;
UPDATE menus SET icon='ri:video-line' WHERE id=707;
UPDATE menus SET icon='ri:headphone-line' WHERE id=708;
