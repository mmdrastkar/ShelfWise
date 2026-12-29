-- Used only on a fresh demo database, after the admin has been inserted.
INSERT INTO readers(name,email,phone,password_hash,role)
SELECT n, CASE i WHEN 1 THEN 'desk@shelfwise.test' WHEN 2 THEN 'alex@shelfwise.test' ELSE 'reader'||i||'@shelfwise.test' END,
 '555-010'||i,'disabled',CASE WHEN i=1 THEN 'Librarian' ELSE 'Member' END
FROM unnest(ARRAY['James Chen','Alex Morgan','Sara Ahmadi','Daniel Lee','Lina Park','Omar Khan','Maya Patel','Noah Hayes','Sam Walker','Ava Kim','Ryan Bell']) WITH ORDINALITY s(n,i);

CREATE TEMP TABLE titles ON COMMIT DROP AS SELECT * FROM (VALUES
 (0,'Dune','Frank Herbert','Science fiction','9780441172719','Ace'),
 (1,'Atomic Habits','James Clear','Psychology','9780735211292','Avery'),
 (2,'The Midnight Library','Matt Haig','Fiction','9780525559474','Viking'),
 (3,'Project Hail Mary','Andy Weir','Science fiction','9780593135204','Ballantine'),
 (4,'Educated','Tara Westover','Memoir','9780399590504','Random House'),
 (5,'The Hobbit','J. R. R. Tolkien','Fantasy','9780547928227','Mariner'),
 (6,'Clean Code','Robert C. Martin','Engineering','9780132350884','Pearson'),
 (7,'Deep Work','Cal Newport','Psychology','9781455586691','Grand Central'),
 (8,'The Pragmatic Programmer','David Thomas, Andrew Hunt','Engineering','9780135957059','Pearson'),
 (9,'The Martian','Andy Weir','Science fiction','9780553418026','Crown'),
 (10,'The Alchemist','Paulo Coelho','Fiction','9780062315007','HarperOne'),
 (11,'The Great Gatsby','F. Scott Fitzgerald','Fiction','9780743273565','Scribner')
) s(idx,title,author,category,isbn,publisher);
INSERT INTO authors(name) SELECT DISTINCT unnest(string_to_array(author,', ')) FROM titles;
INSERT INTO categories(name) SELECT DISTINCT category FROM titles;
INSERT INTO publishers(name) SELECT DISTINCT publisher FROM titles;
INSERT INTO books(title,isbn,publisher_id) SELECT title,isbn,p.id FROM titles JOIN publishers p ON p.name=publisher ORDER BY idx;
INSERT INTO book_authors SELECT b.id,a.id FROM books b JOIN titles USING(isbn) JOIN authors a ON a.name=ANY(string_to_array(author,', '));
INSERT INTO book_categories SELECT b.id,c.id FROM books b JOIN titles USING(isbn) JOIN categories c ON c.name=category;
INSERT INTO copies(book_id) SELECT b.id FROM books b CROSS JOIN generate_series(1,3) s ORDER BY b.id;
CREATE TEMP VIEW sample AS SELECT row_number() OVER(ORDER BY id)-1 n, id FROM readers WHERE role='Member';
INSERT INTO loans(reader_id,copy_id,borrowed,due,returned)
SELECT r.id,(SELECT max(id) FROM copies WHERE book_id=b.id),current_date-18-i*3,current_date-4-i*3,current_date-12-i*3+i%9
FROM generate_series(0,47) i JOIN sample r ON r.n=i%10 JOIN titles t ON t.idx=i%12 JOIN books b USING(isbn);
INSERT INTO loans(reader_id,copy_id,borrowed,due)
SELECT r.id,(SELECT min(id) FROM copies WHERE book_id=b.id),current_date-d,current_date-d+14
FROM unnest(ARRAY[0,1,3,8,12,14,16,20]) WITH ORDINALITY o(d,i)
JOIN sample r ON r.n=i-1 JOIN titles t ON t.idx=i-1 JOIN books b USING(isbn);
INSERT INTO reviews SELECT reader_id,book_id,4+loans.id%2,'' FROM loans JOIN copies ON copy_id=copies.id WHERE returned IS NULL;
INSERT INTO reservations(reader_id,book_id) SELECT r.id,b.id FROM sample r CROSS JOIN books b WHERE n=3 AND b.title='The Midnight Library';
DROP VIEW sample;
