-- Who wrote a comment, so readers see a name instead of a number. Empty for comments written before this.
alter table comments add column username varchar(32);
