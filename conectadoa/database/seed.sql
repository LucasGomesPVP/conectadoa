-- Dados fictícios; somente desenvolvimento.
USE conectadoa;

INSERT INTO usuario (nome, email, senha_hash, perfil)
VALUES
    ('Coordenador Demo', 'coordenador@exemplo.com', '$2y$12$u8JZbTrOX0mG/QA/4OAXROW1h29SVH5uMtr99uzIGiGeKC3JtMARy', 'coordenador');

INSERT INTO categoria (nome)
VALUES
    ('Alimentos'),
    ('Higiene'),
    ('Roupas');

INSERT INTO item (id_categoria, nome, unidade, estoque_minimo)
VALUES
    (1, 'Arroz', 'kg', 5),
    (1, 'Feijão', 'kg', 5),
    (2, 'Sabonete', 'unidade', 10),
    (3, 'Camiseta', 'unidade', 5);
