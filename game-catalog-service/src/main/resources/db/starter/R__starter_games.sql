-- The games that come with the website (frontend/games). Flyway runs this once per database, and again only if
-- this file changes, so a game an administrator deletes stays deleted. creator_id 0 means no account owns it.

insert into games (title, description, genre, playable_url, creator_id, approval_status, created_at, updated_at)
select 'Bridge Builder', 'Brace the road with beams so the truck gets across.', 'Structures', '/games/bridge-builder.html', 0, 'APPROVED', current_timestamp, current_timestamp
where not exists (select 1 from games where playable_url = '/games/bridge-builder.html');

insert into games (title, description, genre, playable_url, creator_id, approval_status, created_at, updated_at)
select 'Logic Gate Lab', 'Choose gates so the lamps match the truth table.', 'Circuits', '/games/logic-gate-lab.html', 0, 'APPROVED', current_timestamp, current_timestamp
where not exists (select 1 from games where playable_url = '/games/logic-gate-lab.html');

insert into games (title, description, genre, playable_url, creator_id, approval_status, created_at, updated_at)
select 'Gear Train', 'Pick gear ratios to hit the target speed and direction.', 'Mechanics', '/games/gear-train.html', 0, 'APPROVED', current_timestamp, current_timestamp
where not exists (select 1 from games where playable_url = '/games/gear-train.html');

insert into games (title, description, genre, playable_url, creator_id, approval_status, created_at, updated_at)
select 'Pipe Flow', 'Turn the pipes to fill every tank before the pressure peaks.', 'Fluids', '/games/pipe-flow.html', 0, 'APPROVED', current_timestamp, current_timestamp
where not exists (select 1 from games where playable_url = '/games/pipe-flow.html');

insert into games (title, description, genre, playable_url, creator_id, approval_status, created_at, updated_at)
select 'Packet Router', 'Get packets home while links keep failing.', 'Networks', '/games/packet-router.html', 0, 'APPROVED', current_timestamp, current_timestamp
where not exists (select 1 from games where playable_url = '/games/packet-router.html');

insert into games (title, description, genre, playable_url, creator_id, approval_status, created_at, updated_at)
select 'Orbit Insertion', 'Time your burns to reach a stable orbit.', 'Aerospace', '/games/orbit-insertion.html', 0, 'APPROVED', current_timestamp, current_timestamp
where not exists (select 1 from games where playable_url = '/games/orbit-insertion.html');
