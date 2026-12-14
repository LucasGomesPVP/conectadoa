import './style.css';

const $ = id => document.getElementById(id);
let token = '';
let perfil = '';
let catalog = [];
let donors = [];
let beneficiaries = [];

const fields = `
    <label>
        Nome
        <input name="nome" maxlength="150" required>
    </label>
    <label>
        CPF (opcional)
        <input name="cpf" maxlength="14">
    </label>
    <label>
        Telefone
        <input name="telefone" maxlength="20">
    </label>
`;

const movement = (id, label) => `
    <section>
        <h2>${label}</h2>
        <form id="${id}">
            <label>
                ${id === 'donation' ? 'Doador' : 'Beneficiário'}
                <select class="person" required></select>
            </label>
            <div class="lines"></div>
            <button type="button" class="add secondary">Adicionar item</button>
            <label>
                Observações
                <input name="observacao" maxlength="2000">
            </label>
            <button>Registrar</button>
        </form>
    </section>
`;

const table = (id, title, headers) => `
    <section>
        <h2>${title}</h2>
        <div class="scroll">
            <table>
                <thead>
                    <tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>
                </thead>
                <tbody id="${id}"></tbody>
            </table>
        </div>
    </section>
`;

$('app').innerHTML = `
    <header>
        <small>PROJETO INTEGRADOR EXTENSIONISTA II · UNIMAR</small>
        <h1>ConectaDoa</h1>
        <p>Gestão de doações para organizações sociais</p>
    </header>
    <section class="health">
        <h2 id="health">Status da API: consultando...</h2>
        <p id="date"></p>
        <button id="refresh">Atualizar status</button>
    </section>
    <section id="login-box">
        <h2>Acesso ao sistema</h2>
        <form id="login">
            <label>
                E-mail
                <input name="email" type="email" required>
            </label>
            <label>
                Senha
                <input name="senha" type="password" required>
            </label>
            <button>Entrar</button>
        </form>
    </section>
    <p id="message" role="status" aria-live="polite"></p>
    <div id="panel" hidden>
        <section>
            <h2 id="welcome"></h2>
            <button id="logout">Sair</button>
        </section>
        <div id="coord">
            <div class="grid">
                <section>
                    <h2>Cadastro de doador</h2>
                    <form id="donor">
                        <input name="id" type="hidden">
                        ${fields}
                        <label>
                            E-mail
                            <input type="email" name="email" maxlength="120">
                        </label>
                        <button>Salvar</button>
                        <button type="button" class="cancel secondary">Limpar</button>
                    </form>
                </section>
                <section>
                    <h2>Cadastro de beneficiário</h2>
                    <form id="beneficiary">
                        <input name="id" type="hidden">
                        ${fields}
                        <label>
                            Endereço
                            <input name="endereco" required maxlength="255">
                        </label>
                        <label>
                            Pessoas na família
                            <input type="number" name="composicao_familiar" min="1" required>
                        </label>
                        <button>Salvar</button>
                        <button type="button" class="cancel secondary">Limpar</button>
                    </form>
                </section>
            </div>
            ${table('donor-rows', 'Doadores', ['Nome', 'E-mail', 'Situação', 'Ações'])}
            ${table('beneficiary-rows', 'Beneficiários', ['Nome', 'Família', 'Situação', 'Ações'])}
        </div>
        <div class="grid">
            ${movement('donation', 'Registrar doação')}
            ${movement('delivery', 'Registrar entrega')}
        </div>
        <section>
            <h2>Estoque</h2>
            <label>
                Filtrar por item ou categoria
                <input id="filter">
            </label>
            <div class="scroll">
                <table>
                    <thead>
                        <tr>
                            <th>Item</th>
                            <th>Categoria</th>
                            <th>Saldo</th>
                            <th>Mínimo</th>
                            <th>Situação</th>
                        </tr>
                    </thead>
                    <tbody id="stock"></tbody>
                </table>
            </div>
        </section>
        ${table('donation-rows', 'Histórico de doações', ['Nº', 'Doador', 'Item', 'Qtd.', 'Status'])}
        ${table('delivery-rows', 'Histórico de entregas', ['Nº', 'Beneficiário', 'Item', 'Qtd.', 'Status'])}
    </div>
    <footer>Lucas Gomes Mendonça Chagas · PIE II · Protótipo acadêmico</footer>
`;

function msg(text) {
    $('message').textContent = text;
}

function logout() {
    token = '';
    perfil = '';
    catalog = [];
    donors = [];
    beneficiaries = [];
    $('panel').hidden = true;
    $('login-box').hidden = false;
    document.querySelectorAll('#panel tbody').forEach(x => x.replaceChildren());
    document.querySelectorAll('#panel form').forEach(f => {
        f.reset();
        if (f.elements.id) {
            f.elements.id.value = '';
        }
    });
    document.querySelectorAll('#panel select,.lines').forEach(x => x.replaceChildren());
    $('welcome').textContent = '';
}

async function api(path, method = 'GET', body) {
    const headers = {};
    if (token) {
        headers.Authorization = 'Bearer ' + token;
    }
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }
    const response = await fetch('/api/' + path, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const data = await response.json();
    if (!response.ok) {
        if (response.status === 401 && token) {
            logout();
        }
        throw Error(data.erro || 'Falha na requisição.');
    }
    return data;
}

async function health() {
    try {
        const d = await api('health');
        $('health').textContent = 'Status da API: ' + d.status;
        $('date').textContent = 'Data e hora: ' + new Date(d.dataHora).toLocaleString('pt-BR');
    } catch {
        $('health').textContent = 'Status da API: indisponível';
        $('date').textContent = 'Inicie a API Express.';
    }
}

function options(el, rows, key, format) {
    el.replaceChildren(new Option('Selecione', ''));
    for (const r of rows) {
        el.add(new Option(format(r), r[key]));
    }
}

function render(id, rows) {
    const el = $(id);
    el.replaceChildren();
    for (const row of rows) {
        const tr = document.createElement('tr');
        for (const v of row) {
            const td = document.createElement('td');
            if (v instanceof Node) {
                td.append(v);
            } else {
                td.textContent = v ?? '—';
            }
            tr.append(td);
        }
        el.append(tr);
    }
}

function button(text, click) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.onclick = () => Promise.resolve().then(click).catch(e => msg(e.message));
    return b;
}

function edit(form, r, key) {
    const f = $(form);
    for (const e of f.elements) {
        if (e.name) {
            e.value = e.name === 'id' ? r[key] : (r[e.name] ?? '');
        }
    }
    f.scrollIntoView({ behavior: 'smooth' });
}

function stock() {
    const filter = $('filter').value.toLowerCase();
    const filteredItems = catalog.filter(item =>
        (item.nome + ' ' + item.categoria).toLowerCase().includes(filter)
    );

    const stockRows = filteredItems.map(item => [
        item.nome,
        item.categoria,
        item.estoque_atual + ' ' + item.unidade,
        item.estoque_minimo,
        Number(item.estoque_atual) <= Number(item.estoque_minimo)
            ? 'Estoque baixo'
            : 'Normal'
    ]);

    render('stock', stockRows);
}

function line(form) {
    const d = document.createElement('div');
    d.className = 'item-row';
    d.innerHTML = `
        <label>
            Item
            <select required></select>
        </label>
        <label>
            Quantidade
            <input class="qty" type="number" min="0.01" max="99999999.99" step="0.01" value="1" required>
        </label>
        ${form.id === 'donation' ? '<label>Validade<input type="date" class="validity"></label>' : ''}
        <button type="button" class="secondary">Remover</button>
    `;
    options(d.querySelector('select'), catalog, 'id_item', i => i.nome + ' (' + i.unidade + ')');
    d.querySelector('button').onclick = () => {
        if (form.querySelector('.lines').children.length > 1) {
            d.remove();
        }
    };
    form.querySelector('.lines').append(d);
}

async function load() {
    const [donorList, beneficiaryList, itemList, donationList, deliveryList] = await Promise.all([
        api('doadores'),
        api('beneficiarios'),
        api('itens'),
        api('doacoes'),
        api('entregas')
    ]);
    donors = donorList;
    beneficiaries = beneficiaryList;
    catalog = itemList;
    const canManage = perfil !== 'voluntario';
    $('coord').hidden = !canManage;
    if (canManage) {
        render('donor-rows', donorList.map(r => {
            const actions = document.createElement('div');
            actions.append(button('Editar', () => edit('donor', r, 'id_doador')));
            if (r.ativo) {
                actions.append(button('Inativar', async () => {
                    if (confirm('Inativar este doador?')) {
                        await api('doadores/' + r.id_doador + '/inativar', 'PATCH');
                        await load();
                    }
                }));
            }
            return [r.nome, r.email, r.ativo ? 'Ativo' : 'Inativo', actions];
        }));
        const beneficiaryRows = beneficiaryList.map(r => [
            r.nome,
            r.composicao_familiar,
            r.status,
            button('Editar', () => edit('beneficiary', r, 'id_beneficiario'))
        ]);
        render('beneficiary-rows', beneficiaryRows);
    }
    for (const f of [$('donation'), $('delivery')]) {
        const isDonation = f.id === 'donation';
        const people = isDonation
            ? donorList.filter(r => r.ativo)
            : beneficiaryList.filter(r => r.status === 'ativo');
        const personId = isDonation ? 'id_doador' : 'id_beneficiario';

        options(f.querySelector('.person'), people, personId, r => r.nome);
        f.querySelector('.lines').replaceChildren();
        line(f);
    }
    stock();
    render('donation-rows', donationList.map(r => {
        let s = r.status;
        if (canManage) {
            s = document.createElement('select');
            for (const x of ['recebida', 'triagem', 'disponível', 'destinada', 'encerrada']) {
                s.add(new Option(x, x, false, x === r.status));
            }
            s.onchange = async () => {
                try {
                    await api('doacoes/' + r.id_doacao + '/status', 'PATCH', { status: s.value });
                    await load();
                } catch (e) {
                    s.value = r.status;
                    msg(e.message);
                }
            };
        }
        return [r.id_doacao, r.doador, r.item, r.quantidade, s];
    }));
    render('delivery-rows', deliveryList.map(r => [r.id_entrega, r.beneficiario, r.item, r.quantidade, r.status]));
}

function submit(form, action) {
    form.onsubmit = async (e) => {
        e.preventDefault();
        const buttons = [...form.querySelectorAll('button')];
        buttons.forEach(b => b.disabled = true);
        try {
            await action();
        } catch (err) {
            msg(err.message);
        } finally {
            buttons.forEach(b => b.disabled = false);
        }
    };
}

submit($('login'), async () => {
    const r = await api('auth/login', 'POST', Object.fromEntries(new FormData($('login'))));
    token = r.token;
    perfil = r.perfil;
    $('welcome').textContent = 'Olá, ' + r.nome;
    $('login').reset();
    $('login-box').hidden = true;
    $('panel').hidden = false;
    msg('Sessão iniciada.');
    await load();
});
$('logout').onclick = () => {
    logout();
    msg('Sessão encerrada.');
};
$('refresh').onclick = health;
$('filter').oninput = stock;

for (const [id, path] of [['donor', 'doadores'], ['beneficiary', 'beneficiarios']]) {
    const f = $(id);
    f.querySelector('.cancel').onclick = () => {
        f.reset();
        f.elements.id.value = '';
    };
    submit(f, async () => {
        const b = Object.fromEntries(new FormData(f));
        const id = b.id;
        delete b.id;
        await api(path + (id ? '/' + id : ''), id ? 'PUT' : 'POST', b);
        f.reset();
        f.elements.id.value = '';
        msg('Cadastro salvo.');
        await load();
    });
}

for (const [id, path, key] of [['donation', 'doacoes', 'id_doador'], ['delivery', 'entregas', 'id_beneficiario']]) {
    const f = $(id);
    f.querySelector('.add').onclick = () => line(f);
    submit(f, async () => {
        const itens = [...f.querySelectorAll('.item-row')].map(r => ({
            id_item: Number(r.querySelector('select').value),
            quantidade: Number(r.querySelector('.qty').value),
            ...(id === 'donation' ? { validade: r.querySelector('.validity').value || null } : {})
        }));
        const result = await api(path, 'POST', {
            [key]: Number(f.querySelector('.person').value),
            itens,
            observacao: f.elements.observacao.value
        });
        f.reset();
        msg('Registro concluído. Protocolo ' + result.id);
        await load();
    });
}

health();
