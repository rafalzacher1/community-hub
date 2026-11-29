-- M6: normalize group kinds and visibility constraint (incremental).

UPDATE groups SET kind = 'group' WHERE kind IN ('interest', 'chapter');
UPDATE groups SET visibility = 'members' WHERE visibility NOT IN ('public', 'members');