import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const app = express();

app.use(express.json({ limit: '64kb' }));

const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'conectadoa',
    connectionLimit: 5
});

const secret = process.env.JWT_SECRET;

const fail = (status, message) => Object.assign(new Error(message), { status });

const need = (condition, message) => {
    if (!condition) {
        throw fail(400, message);
    }
};

const str = (v, max, required = false) => {
    need(v == null || typeof v === 'string', 'Texto inválido.');
    const s = (v || '').trim();
    need(s.length <= max && (!required || s.length > 0), 'Campo obrigatório ou comprimento inválido.');
    return s || null;
};

const id = v => Number.isSafeInteger(v) && v > 0;

const list = async (sql, params = []) => (await pool.execute(sql, params))[0];

app.get('/api/health', (_req, res) => res.json({ status: 'ok', dataHora: new Date().toISOString() }));

app.post('/api/auth/login', async (req, res) => {
    if (!secret || secret.length < 32) {
        throw fail(503, 'Configure JWT_SECRET com pelo menos 32 caracteres.');
    }
    const email = str(req.body?.email, 120, true);
    const senha = req.body?.senha;
    need(typeof senha === 'string' && senha.length > 0 && Buffer.byteLength(senha) <= 72, 'Senha inválida.');
    const [u] = await list('SELECT * FROM usuario WHERE email=? AND ativo=1', [email]);
    if (!u || !(await bcrypt.compare(senha, u.senha_hash))) {
        throw fail(401, 'Credenciais inválidas.');
    }
    res.json({
        token: jwt.sign({ sub: String(u.id_usuario) }, secret, { expiresIn: '1h', algorithm: 'HS256' }),
        nome: u.nome,
        perfil: u.perfil
    });
});

app.use('/api', async (req, _res, next) => {
    let claims;
    try {
        const token = (req.headers.authorization || '').replace(/^Bearer /, '');
        claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
    } catch {
        throw fail(401, 'Sessão inválida ou expirada.');
    }
    const [u] = await list('SELECT id_usuario,nome,perfil FROM usuario WHERE id_usuario=? AND ativo=1', [claims.sub]);
    if (!u) {
        throw fail(401, 'Usuário inativo.');
    }
    req.user = u;
    next();
});

const coord = (req, _res, next) => {
    if (!['admin', 'coordenador'].includes(req.user.perfil)) {
        throw fail(403, 'Acesso restrito à coordenação.');
    }
    next();
};

const donor = b => [str(b.nome, 150, true), str(b.cpf, 14), str(b.email, 120), str(b.telefone, 20)];

app.get('/api/doadores', async (req, res) => {
    const query = req.user.perfil === 'voluntario'
        ? 'SELECT id_doador,nome,ativo FROM doador WHERE ativo=1 ORDER BY nome'
        : 'SELECT id_doador,nome,cpf,email,telefone,ativo FROM doador ORDER BY nome';
    const result = await list(query);
    res.json(result);
});

app.post('/api/doadores', coord, async (req, res) => {
    const [r] = await pool.execute(
        'INSERT INTO doador (nome,cpf,email,telefone) VALUES (?,?,?,?)',
        donor(req.body || {})
    );
    res.status(201).json({ id: r.insertId });
});

app.put('/api/doadores/:id', coord, async (req, res) => {
    const [r] = await pool.execute(
        'UPDATE doador SET nome=?,cpf=?,email=?,telefone=? WHERE id_doador=?',
        [...donor(req.body || {}), req.params.id]
    );
    if (!r.affectedRows) {
        throw fail(404, 'Doador não encontrado.');
    }
    res.json({ ok: true });
});

app.patch('/api/doadores/:id/inativar', coord, async (req, res) => {
    const [r] = await pool.execute('UPDATE doador SET ativo=0 WHERE id_doador=?', [req.params.id]);
    if (!r.affectedRows) {
        throw fail(404, 'Doador não encontrado.');
    }
    res.json({ ok: true });
});

app.get('/api/beneficiarios', async (req, res) => {
    const query = req.user.perfil === 'voluntario'
        ? "SELECT id_beneficiario,nome,status FROM beneficiario WHERE status='ativo'"
        : `
        SELECT id_beneficiario,nome,cpf,endereco,telefone,composicao_familiar,status
        FROM beneficiario
        ORDER BY nome
    `;
    const result = await list(query);
    res.json(result);
});

const benef = b => {
    const n = Number(b.composicao_familiar);
    need(id(n) && n <= 2147483647, 'Composição familiar deve ser positiva.');
    return [str(b.nome, 150, true), str(b.cpf, 14), str(b.endereco, 255, true), str(b.telefone, 20), n];
};

app.post('/api/beneficiarios', coord, async (req, res) => {
    const [r] = await pool.execute(
        'INSERT INTO beneficiario (nome,cpf,endereco,telefone,composicao_familiar) VALUES (?,?,?,?,?)',
        benef(req.body || {})
    );
    res.status(201).json({ id: r.insertId });
});

app.put('/api/beneficiarios/:id', coord, async (req, res) => {
    const [r] = await pool.execute(`
        UPDATE beneficiario
        SET nome=?,cpf=?,endereco=?,telefone=?,composicao_familiar=?
        WHERE id_beneficiario=?
    `, [...benef(req.body || {}), req.params.id]);
    if (!r.affectedRows) {
        throw fail(404, 'Beneficiário não encontrado.');
    }
    res.json({ ok: true });
});

app.get('/api/itens', async (_req, res) => {
    const query = `
        SELECT i.id_item,i.nome,i.unidade,i.estoque_atual,i.estoque_minimo,c.nome AS categoria
        FROM item i
        JOIN categoria c USING(id_categoria)
        ORDER BY i.nome
    `;
    const result = await list(query);
    res.json(result);
});

app.get('/api/doacoes', async (_req, res) => {
    const query = `
        SELECT d.id_doacao, d.data_recebimento,d.status,dr.nome AS doador,i.nome AS item,di.quantidade
        FROM doacao d
        JOIN doador dr USING(id_doador)
        JOIN doacao_item di USING(id_doacao)
        JOIN item i USING(id_item)
        ORDER BY d.id_doacao DESC
    `;
    const result = await list(query);
    res.json(result);
});

app.get('/api/entregas', async (_req, res) => {
    const query = `
        SELECT e.id_entrega,e.data_entrega,e.status,b.nome AS beneficiario,i.nome AS item,ei.quantidade
        FROM entrega e
        JOIN beneficiario b USING(id_beneficiario)
        JOIN entrega_item ei USING(id_entrega)
        JOIN item i USING(id_item)
        ORDER BY e.id_entrega DESC
    `;
    const result = await list(query);
    res.json(result);
});

app.patch('/api/doacoes/:id/status', coord, async (req, res) => {
    const s = req.body?.status;
    need(['recebida', 'triagem', 'disponível', 'destinada', 'encerrada'].includes(s), 'Status inválido.');
    const [r] = await pool.execute('UPDATE doacao SET status=? WHERE id_doacao=?', [s, req.params.id]);
    if (!r.affectedRows) {
        throw fail(404, 'Doação não encontrada.');
    }
    res.json({ ok: true });
});

function rows(b) {
    const a = b?.itens;
    need(Array.isArray(a) && a.length > 0 && a.length <= 50, 'Informe de 1 a 50 itens.');
    const validItems = a.every(item =>
        item &&
        id(item.id_item) &&
        typeof item.quantidade === 'number' &&
        item.quantidade > 0 &&
        item.quantidade <= 99999999.99 &&
        /^\d+(\.\d{1,2})?$/.test(String(item.quantidade))
    );
    need(validItems, 'Quantidade inválida.');
    need(new Set(a.map(x => x.id_item)).size === a.length, 'Não repita itens.');
    return [...a].sort((a, b) => a.id_item - b.id_item);
}

async function movement(req, res, incoming) {
    const body = req.body || {};
    const items = rows(body);
    const personId = incoming ? body.id_doador : body.id_beneficiario;
    need(id(personId), 'Selecione um cadastro válido.');
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const personQuery = incoming
            ? 'SELECT id_doador FROM doador WHERE id_doador=? AND ativo=1 FOR UPDATE'
            : "SELECT id_beneficiario FROM beneficiario WHERE id_beneficiario=? AND status='ativo' FOR UPDATE";
        const [people] = await connection.execute(personQuery, [personId]);
        if (!people.length) {
            throw fail(409, 'Cadastro inexistente ou inativo.');
        }
        const movementQuery = incoming
            ? 'INSERT INTO doacao (id_doador,id_usuario,observacao) VALUES (?,?,?)'
            : "INSERT INTO entrega (id_beneficiario,id_usuario,status,observacao) VALUES (?,?,'concluida',?)";
        const [result] = await connection.execute(movementQuery, [
            personId,
            req.user.id_usuario,
            str(body.observacao, 2000)
        ]);

        for (const item of items) {
            const stockQuery = incoming
                ? 'UPDATE item SET estoque_atual=estoque_atual+? WHERE id_item=?'
                : 'UPDATE item SET estoque_atual=estoque_atual-? WHERE id_item=? AND estoque_atual>=?';
            const stockParams = incoming
                ? [item.quantidade, item.id_item]
                : [item.quantidade, item.id_item, item.quantidade];

            const [updated] = await connection.execute(stockQuery, stockParams);
            if (!updated.affectedRows) {
                throw fail(409, 'Item inexistente ou estoque insuficiente.');
            }
            if (incoming) {
                await connection.execute(
                    'INSERT INTO doacao_item (id_doacao,id_item,quantidade,validade) VALUES (?,?,?,?)',
                    [result.insertId, item.id_item, item.quantidade, str(item.validade, 10)]
                );
            } else {
                await connection.execute(
                    'INSERT INTO entrega_item (id_entrega,id_item,quantidade) VALUES (?,?,?)',
                    [result.insertId, item.id_item, item.quantidade]
                );
            }
        }
        await connection.commit();
        res.status(201).json({ id: result.insertId });
    } catch (e) {
        await connection.rollback();
        throw e;
    } finally {
        connection.release();
    }
}

app.post('/api/doacoes', (req, res) => movement(req, res, true));

app.post('/api/entregas', (req, res) => movement(req, res, false));

app.use((err, _req, res, _next) => {
    if (err.status) {
        return res.status(err.status).json({ erro: err.message });
    }
    if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ erro: 'Registro duplicado.' });
    }
    const invalidDataErrors = [
        'ER_NO_REFERENCED_ROW_2',
        'ER_CHECK_CONSTRAINT_VIOLATED',
        'ER_TRUNCATED_WRONG_VALUE',
        'ER_DATA_TOO_LONG',
        'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD'
    ];
    if (invalidDataErrors.includes(err.code)) {
        return res.status(400).json({ erro: 'Dados inválidos.' });
    }
    console.error(err.code || 'Falha interna');
    res.status(500).json({ erro: 'Falha ao acessar o banco. Confira a configuração.' });
});

app.listen(Number(process.env.PORT || 3000), '127.0.0.1', () => console.log('API ConectaDoa iniciada.'));
