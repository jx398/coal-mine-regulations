-- 给书籍/课件/视频/音频管理页加 kbType meta
UPDATE menus SET extraMeta='{"kbType":"books","kbTypeName":"书籍","kbAcceptTypes":".pdf,.doc,.docx,.epub"}' WHERE id=7051;
UPDATE menus SET extraMeta='{"kbType":"books","kbTypeName":"书籍"}' WHERE id=7052;
UPDATE menus SET extraMeta='{"kbType":"courseware","kbTypeName":"课件","kbAcceptTypes":".pdf,.ppt,.pptx,.doc,.docx"}' WHERE id=7061;
UPDATE menus SET extraMeta='{"kbType":"courseware","kbTypeName":"课件"}' WHERE id=7062;
UPDATE menus SET extraMeta='{"kbType":"videos","kbTypeName":"视频","kbAcceptTypes":".mp4,.avi,.mov,.mkv,.webm","kbShowDuration":true}' WHERE id=7071;
UPDATE menus SET extraMeta='{"kbType":"videos","kbTypeName":"视频"}' WHERE id=7072;
UPDATE menus SET extraMeta='{"kbType":"audios","kbTypeName":"音频","kbAcceptTypes":".mp3,.wav,.flac,.aac,.m4a","kbShowDuration":true}' WHERE id=7081;
UPDATE menus SET extraMeta='{"kbType":"audios","kbTypeName":"音频"}' WHERE id=7082;
