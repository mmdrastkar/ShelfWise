SELECT jsonb_build_object(
 'me',$1::int,'today',current_date,
 'people',ARRAY(SELECT jsonb_build_object('id',id,'name',name,'email',email,'phone',phone,'role',role)
  FROM readers WHERE NOT archived AND ($2 OR id=$1) ORDER BY name),
 'books',ARRAY(SELECT jsonb_build_object('id',b.id,'title',title,'publisher',p.name,'cover',cover,'isbn',isbn,
  'authors',ARRAY(SELECT name FROM book_authors ba JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id ORDER BY name),
  'categories',ARRAY(SELECT name FROM book_categories bc JOIN categories c ON c.id=bc.category_id WHERE bc.book_id=b.id ORDER BY name),
  'copies',(SELECT count(*) FROM copies WHERE book_id=b.id),
  'available',(SELECT count(*) FROM copies c WHERE book_id=b.id AND NOT EXISTS(SELECT 1 FROM loans WHERE copy_id=c.id AND returned IS NULL)),
  'waiting',(SELECT count(*) FROM reservations WHERE book_id=b.id AND NOT closed))
  FROM books b JOIN publishers p ON p.id=b.publisher_id WHERE NOT b.archived ORDER BY b.id),
 'loans',ARRAY(SELECT jsonb_build_object('id',l.id,'readerId',r.id,'name',r.name,'bookId',b.id,'title',b.title,
  'copyId',c.id,'borrowed',borrowed,'due',due,'returned',returned,'renewed',renewed,
  'cents',coalesce(cents,0),'paid',coalesce(paid,false))
  FROM loans l JOIN copies c ON c.id=l.copy_id JOIN books b ON b.id=c.book_id JOIN readers r ON r.id=l.reader_id
  LEFT JOIN fines f ON f.loan_id=l.id WHERE $2 OR r.id=$1 ORDER BY borrowed DESC,l.id DESC),
 'reservations', ARRAY(SELECT jsonb_build_object('id',q.id,'bookId',q.book_id,'title',b.title,'readerId',q.reader_id,
  'name',r.name,'created',created,'position',pos)
  FROM (SELECT *,row_number() OVER(PARTITION BY book_id ORDER BY id) pos FROM reservations WHERE NOT closed) q
  JOIN readers r ON r.id=q.reader_id JOIN books b ON b.id=q.book_id WHERE $2 OR r.id=$1 ORDER BY q.id),
 'reviews',ARRAY(SELECT jsonb_build_object('readerId',reader_id,'name',r.name,'bookId',book_id,'stars',stars,'comment',comment)
  FROM reviews JOIN readers r ON r.id=reader_id),
 'notices',ARRAY(SELECT jsonb_build_object('text',en,'persian',fa,'seen',seen) FROM notices WHERE reader_id=$1 ORDER BY id DESC LIMIT 30),
 'audit',ARRAY(SELECT jsonb_build_object('at',at,'name',r.name,'action',action,'target',target) FROM audits a
  JOIN readers r ON r.id=a.reader_id WHERE $3 ORDER BY a.id DESC LIMIT 100)
)
