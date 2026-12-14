-- ConectaDoa | PIE II | Lucas Gomes Mendonça Chagas
-- Base: MER e dicionário do PIE I, páginas 5 a 7.
-- ATENÇÃO: recria o banco, apagando todos os registros. Somente para desenvolvimento.
SET NAMES utf8mb4;
DROP DATABASE IF EXISTS conectadoa;
CREATE DATABASE conectadoa CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE conectadoa;

CREATE TABLE doador (
  id_doador INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  cpf VARCHAR(14) UNIQUE,
  email VARCHAR(120) UNIQUE,
  telefone VARCHAR(20),
  -- Endereço do doador omitido por minimização de dados (LGPD).
  data_cadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ativo BOOLEAN NOT NULL DEFAULT TRUE CHECK (ativo IN (0, 1))
) ENGINE = InnoDB;

CREATE TABLE beneficiario (
  id_beneficiario INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  cpf VARCHAR(14) UNIQUE,
  endereco VARCHAR(255) NOT NULL,
  telefone VARCHAR(20),
  composicao_familiar INT NOT NULL CHECK (composicao_familiar > 0),
  observacao_social TEXT,
  status ENUM('ativo', 'suspenso', 'encerrado') NOT NULL DEFAULT 'ativo'
) ENGINE = InnoDB;

CREATE TABLE usuario (
  id_usuario INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  perfil ENUM('admin', 'coordenador', 'voluntario') NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE CHECK (ativo IN (0, 1))
) ENGINE = InnoDB;

CREATE TABLE categoria (
  id_categoria INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(80) NOT NULL UNIQUE,
  descricao VARCHAR(255),
  ativo BOOLEAN NOT NULL DEFAULT TRUE CHECK (ativo IN (0, 1))
) ENGINE = InnoDB;

CREATE TABLE item (
  id_item INT AUTO_INCREMENT PRIMARY KEY,
  id_categoria INT NOT NULL,
  nome VARCHAR(120) NOT NULL,
  unidade VARCHAR(20) NOT NULL,
  estoque_atual DECIMAL(10, 2) NOT NULL DEFAULT 0 CHECK (estoque_atual >= 0),
  estoque_minimo DECIMAL(10, 2) NOT NULL DEFAULT 0 CHECK (estoque_minimo >= 0),
  FOREIGN KEY (id_categoria) REFERENCES categoria (id_categoria),
  UNIQUE (id_categoria, nome, unidade)
) ENGINE = InnoDB;

CREATE TABLE doacao (
  id_doacao INT AUTO_INCREMENT PRIMARY KEY,
  id_doador INT NOT NULL,
  id_usuario INT NOT NULL,
  data_recebimento DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('recebida', 'triagem', 'disponível', 'destinada', 'encerrada') NOT NULL DEFAULT 'recebida',
  observacao TEXT,
  FOREIGN KEY (id_doador) REFERENCES doador (id_doador),
  FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario),
  INDEX idx_doacao_data (data_recebimento)
) ENGINE = InnoDB;

-- Chave composta exigida na Atividade 2; ID original preservado como UNIQUE.
-- Uma linha por item na doação; lotes com validades diferentes exigem registros separados.
CREATE TABLE doacao_item (
  id_doacao_item INT AUTO_INCREMENT UNIQUE,
  id_doacao INT NOT NULL,
  id_item INT NOT NULL,
  quantidade DECIMAL(10, 2) NOT NULL CHECK (quantidade > 0),
  validade DATE,
  condicao VARCHAR(30),
  PRIMARY KEY (id_doacao, id_item),
  FOREIGN KEY (id_doacao) REFERENCES doacao (id_doacao) ON DELETE CASCADE,
  FOREIGN KEY (id_item) REFERENCES item (id_item)
) ENGINE = InnoDB;

CREATE TABLE entrega (
  id_entrega INT AUTO_INCREMENT PRIMARY KEY,
  id_beneficiario INT NOT NULL,
  id_usuario INT NOT NULL,
  data_entrega DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('planejada', 'concluida', 'cancelada') NOT NULL DEFAULT 'planejada',
  observacao TEXT,
  FOREIGN KEY (id_beneficiario) REFERENCES beneficiario (id_beneficiario),
  FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario),
  INDEX idx_entrega_data (data_entrega)
) ENGINE = InnoDB;

CREATE TABLE entrega_item (
  id_entrega_item INT AUTO_INCREMENT UNIQUE,
  id_entrega INT NOT NULL,
  id_item INT NOT NULL,
  quantidade DECIMAL(10, 2) NOT NULL CHECK (quantidade > 0),
  PRIMARY KEY (id_entrega, id_item),
  FOREIGN KEY (id_entrega) REFERENCES entrega (id_entrega) ON DELETE CASCADE,
  FOREIGN KEY (id_item) REFERENCES item (id_item)
) ENGINE = InnoDB;
-- Não excluir diretamente doações/entregas confirmadas: o saldo é mantido pela API em transações.
