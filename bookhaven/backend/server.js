'use strict';
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const Database = require('better-sqlite3');
const crypto = require('node:crypto');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = path.resolve(__dirname, '..');
const db = new Database(path.join(__dirname, 'bookhaven.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
 phone TEXT DEFAULT '', password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS books (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL, category TEXT NOT NULL,
 price REAL NOT NULL CHECK(price >= 0), isbn TEXT DEFAULT '', description TEXT DEFAULT '',
 stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0), cover TEXT DEFAULT '', seller_id INTEGER,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(seller_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS orders (
 id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, total REAL NOT NULL, status TEXT NOT NULL DEFAULT 'قيد التجهيز',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS order_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, book_id TEXT NOT NULL,
 title TEXT NOT NULL, price REAL NOT NULL, quantity INTEGER NOT NULL,
 FOREIGN KEY(order_id) REFERENCES orders(id)
);
CREATE TABLE IF NOT EXISTS borrows (
 id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, book_id TEXT NOT NULL, start_date TEXT NOT NULL,
 end_date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'قيد المراجعة', created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(book_id) REFERENCES books(id)
);
CREATE TABLE IF NOT EXISTS messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL,
 subject TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const seed = [
['b1','The Great Gatsby','F. Scott Fitzgerald','Classic Literature',220,'9780743273565','A classic novel set in the Jazz Age.',8,'https://covers.openlibrary.org/b/isbn/9780743273565-L.jpg'],
['b2','1984','George Orwell','Dystopian Fiction',185,'9780451524935','A dystopian novel about surveillance and freedom.',12,'https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg'],
['b3','Pride and Prejudice','Jane Austen','Romance',195,'9780141439518','A beloved novel about manners and love.',6,'https://covers.openlibrary.org/b/isbn/9780141439518-L.jpg'],
['b4','The Hobbit','J.R.R. Tolkien','Fantasy',280,'9780547928227','Bilbo Baggins joins an unexpected adventure.',5,'https://covers.openlibrary.org/b/isbn/9780547928227-L.jpg'],
['b5','To Kill a Mockingbird','Harper Lee','Classic Literature',210,'9780061120084','A story of childhood, justice and empathy.',7,'https://covers.openlibrary.org/b/isbn/9780061120084-L.jpg'],
['b6','The Alchemist','Paulo Coelho','Fiction',175,'9780062315007','A shepherd travels in search of treasure.',10,'https://covers.openlibrary.org/b/isbn/9780062315007-L.jpg'],
['b7','Atomic Habits','James Clear','Self Development',320,'9780735211292','A guide to building better habits.',9,'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg'],
['b8','The Psychology of Money','Morgan Housel','Business & Finance',295,'9780857197689','Lessons about wealth and human behavior.',4,'https://covers.openlibrary.org/b/isbn/9780857197689-L.jpg'],
['b9','Sapiens','Yuval Noah Harari','History',350,'9780062316097','A history of humankind.',3,'https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg'],
['b10','Harry Potter and the Philosopher’s Stone','J.K. Rowling','Fantasy',260,'9780747532699','The first adventure of Harry Potter.',11,'https://covers.openlibrary.org/b/isbn/9780747532699-L.jpg'],
['b11','The Little Prince','Antoine de Saint-Exupéry','Fable',150,'9780156012195','A poetic tale about friendship and imagination.',13,'https://covers.openlibrary.org/b/isbn/9780156012195-L.jpg'],
['b12','A Brief History of Time','Stephen Hawking','Science',275,'9780553380163','An introduction to cosmology and the universe.',5,'https://covers.openlibrary.org/b/isbn/9780553380163-L.jpg']
];
const insertBook = db.prepare('INSERT OR IGNORE INTO books (id,title,author,category,price,isbn,description,stock,cover) VALUES (?,?,?,?,?,?,?,?,?)');
seed.forEach(row => insertBook.run(...row));

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '30kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(session({
  name: 'bookhaven.sid', secret: process.env.SESSION_SECRET || 'CHANGE_THIS_SECRET_BEFORE_DEPLOYMENT_' + crypto.randomBytes(24).toString('hex'),
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 1000*60*60*24 }
}));
const authLimiter = rateLimit({ windowMs: 15*60*1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });
const requireAuth = (req,res,next) => req.session.user ? next() : res.status(401).json({error:'يجب تسجيل الدخول أولًا'});
const clean = v => String(v ?? '').trim();
const hashPassword = (password, salt) => crypto.scryptSync(password, salt, 64).toString('hex');
const publicUser = u => ({id:u.id,name:u.name,email:u.email,phone:u.phone});

app.get('/api/health', (req,res) => res.json({status:'ok',service:'BookHaven API'}));
app.get('/api/books', (req,res) => {
 const {q='',category=''} = req.query;
 let sql='SELECT * FROM books WHERE 1=1', args=[];
 if(q){sql+=' AND (title LIKE ? OR author LIKE ? OR isbn LIKE ?)';args.push(`%${q}%`,`%${q}%`,`%${q}%`)}
 if(category){sql+=' AND category=?';args.push(category)}
 sql+=' ORDER BY created_at DESC, title COLLATE NOCASE';
 res.json(db.prepare(sql).all(...args));
});
app.get('/api/books/:id', (req,res) => {
 const book=db.prepare('SELECT * FROM books WHERE id=?').get(req.params.id);
 if(!book)return res.status(404).json({error:'الكتاب غير موجود'});res.json(book);
});
app.post('/api/auth/register', authLimiter, (req,res) => {
 const name=clean(req.body.name),email=clean(req.body.email).toLowerCase(),phone=clean(req.body.phone),password=String(req.body.password||'');
 if(name.length<2||!/^\S+@\S+\.\S+$/.test(email)||password.length<8)return res.status(400).json({error:'أدخل اسمًا صحيحًا وبريدًا صحيحًا وكلمة مرور 8 أحرف على الأقل'});
 const salt=crypto.randomBytes(16).toString('hex'),password_hash=hashPassword(password,salt);
 try{const info=db.prepare('INSERT INTO users(name,email,phone,password_hash,salt) VALUES(?,?,?,?,?)').run(name,email,phone,password_hash,salt);const u=db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);req.session.user=publicUser(u);res.status(201).json({user:req.session.user})}
 catch(e){if(String(e.message).includes('UNIQUE'))return res.status(409).json({error:'هذا البريد مسجل بالفعل'});throw e}
});
app.post('/api/auth/login', authLimiter, (req,res) => {
 const email=clean(req.body.email).toLowerCase(),password=String(req.body.password||'');const u=db.prepare('SELECT * FROM users WHERE email=?').get(email);
 if(!u||!crypto.timingSafeEqual(Buffer.from(hashPassword(password,u.salt),'hex'),Buffer.from(u.password_hash,'hex')))return res.status(401).json({error:'البريد الإلكتروني أو كلمة المرور غير صحيحة'});
 req.session.user=publicUser(u);res.json({user:req.session.user});
});
app.post('/api/auth/logout',(req,res)=>req.session.destroy(()=>{res.clearCookie('bookhaven.sid');res.json({ok:true})}));
app.get('/api/me',(req,res)=>res.json({user:req.session.user||null}));
app.post('/api/orders',requireAuth,(req,res)=>{
 const items=Array.isArray(req.body.items)?req.body.items:[];if(!items.length)return res.status(400).json({error:'السلة فارغة'});
 const orderId='ORD-'+Date.now()+'-'+crypto.randomBytes(3).toString('hex');
 const create=db.transaction(()=>{let total=0;const normalized=[];for(const item of items){const book=db.prepare('SELECT * FROM books WHERE id=?').get(clean(item.id));const qty=Math.floor(Number(item.qty));if(!book||!Number.isInteger(qty)||qty<1||qty>20||book.stock<qty)throw new Error(`الكمية غير متاحة للكتاب: ${book?.title||'غير معروف'}`);total+=book.price*qty;normalized.push({book,qty})}db.prepare('INSERT INTO orders(id,user_id,total) VALUES(?,?,?)').run(orderId,req.session.user.id,total);for(const x of normalized){db.prepare('INSERT INTO order_items(order_id,book_id,title,price,quantity) VALUES(?,?,?,?,?)').run(orderId,x.book.id,x.book.title,x.book.price,x.qty);db.prepare('UPDATE books SET stock=stock-? WHERE id=?').run(x.qty,x.book.id)}return total});
 try{const total=create();res.status(201).json({id:orderId,total,status:'قيد التجهيز'})}catch(e){res.status(400).json({error:e.message})}
});
app.get('/api/orders',requireAuth,(req,res)=>{const orders=db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC').all(req.session.user.id);const getItems=db.prepare('SELECT * FROM order_items WHERE order_id=?');res.json(orders.map(o=>({...o,items:getItems.all(o.id)})))});
app.post('/api/borrows',requireAuth,(req,res)=>{
 const bookId=clean(req.body.bookId),start=clean(req.body.start),duration=Number(req.body.duration);const book=db.prepare('SELECT * FROM books WHERE id=?').get(bookId);
 if(!book||book.stock<1)return res.status(400).json({error:'الكتاب غير متاح للاستعارة'});
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||![7,14,21,30].includes(duration))return res.status(400).json({error:'بيانات الاستعارة غير صحيحة'});
 const end=new Date(start+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+duration);const id='BR-'+Date.now();db.prepare('INSERT INTO borrows(id,user_id,book_id,start_date,end_date) VALUES(?,?,?,?,?)').run(id,req.session.user.id,bookId,start,end.toISOString().slice(0,10));res.status(201).json({id,endDate:end.toISOString().slice(0,10),status:'قيد المراجعة'});
});
app.get('/api/borrows',requireAuth,(req,res)=>res.json(db.prepare('SELECT borrows.*,books.title,books.author FROM borrows JOIN books ON books.id=borrows.book_id WHERE user_id=? ORDER BY borrows.created_at DESC').all(req.session.user.id)));
app.post('/api/books',requireAuth,(req,res)=>{
 const b=req.body||{},title=clean(b.title),author=clean(b.author),category=clean(b.category),price=Number(b.price),stock=Math.floor(Number(b.stock));
 if(title.length<2||author.length<2||!category||!Number.isFinite(price)||price<=0||!Number.isInteger(stock)||stock<1)return res.status(400).json({error:'راجع بيانات الكتاب والسعر والكمية'});
 const id='u'+Date.now()+crypto.randomBytes(2).toString('hex');db.prepare('INSERT INTO books(id,title,author,category,price,isbn,description,stock,cover,seller_id) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,title,author,category,price,clean(b.isbn),clean(b.description),stock,clean(b.cover),req.session.user.id);res.status(201).json(db.prepare('SELECT * FROM books WHERE id=?').get(id));
});
app.post('/api/contact',(req,res)=>{const {name,email,subject,message}=req.body||{};if(!clean(name)||!/^\S+@\S+\.\S+$/.test(clean(email))||!clean(subject)||clean(message).length<5)return res.status(400).json({error:'أكمل جميع بيانات الرسالة'});db.prepare('INSERT INTO messages(name,email,subject,message) VALUES(?,?,?,?)').run(clean(name),clean(email),clean(subject),clean(message));res.status(201).json({ok:true})});
app.use('/api', (req,res)=>res.status(404).json({error:'API route not found'}));
// Never expose backend source files or the SQLite database through static hosting.
app.use('/backend', (req,res)=>res.status(404).send('Not found'));
app.use(express.static(ROOT, { dotfiles: 'deny', index: 'index.html' }));
app.listen(PORT,()=>console.log(`BookHaven running at http://localhost:${PORT}`));
