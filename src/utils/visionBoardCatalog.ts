export interface VisionLibraryImage {
  id: string;
  title: string;
  category: VisionCategoryId;
  url: string;
  thumbUrl: string;
  tags: string[];
  source: 'curated' | 'wikimedia' | 'openverse';
}

export type VisionCategoryId =
  | 'all'
  | 'viagens'
  | 'imoveis'
  | 'carros'
  | 'familia'
  | 'financas'
  | 'saude'
  | 'pets'
  | 'carreira'
  | 'natureza'
  | 'aviacao'
  | 'espiritualidade'
  | 'lifestyle';

export const VISION_CATEGORIES: Array<{ id: VisionCategoryId; label: string; emoji: string }> = [
  { id: 'all', label: 'Todas', emoji: '✨' },
  { id: 'viagens', label: 'Lugares & Viagens', emoji: '🌍' },
  { id: 'imoveis', label: 'Imóveis & Casas', emoji: '🏡' },
  { id: 'carros', label: 'Carros & Motos', emoji: '🏎️' },
  { id: 'familia', label: 'Casal & Família', emoji: '❤️' },
  { id: 'financas', label: 'Finanças & Liberdade', emoji: '💰' },
  { id: 'saude', label: 'Saúde & Corpo', emoji: '💪' },
  { id: 'pets', label: 'Pets', emoji: '🐾' },
  { id: 'carreira', label: 'Carreira & Sucesso', emoji: '🚀' },
  { id: 'aviacao', label: 'Avião & Passaporte', emoji: '✈️' },
  { id: 'natureza', label: 'Paisagens', emoji: '🏔️' },
  { id: 'espiritualidade', label: 'Paz & Propósito', emoji: '🧘' },
  { id: 'lifestyle', label: 'Estilo de Vida', emoji: '🌟' },
];

const u = (photoId: string, w = 800) =>
  `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=${w}&q=80`;

function makeItem(
  id: string,
  title: string,
  category: VisionCategoryId,
  photoId: string,
  tags: string[]
): VisionLibraryImage {
  return {
    id,
    title,
    category,
    url: u(photoId, 900),
    thumbUrl: u(photoId, 480),
    tags,
    source: 'curated',
  };
}

export const CURATED_VISION_IMAGES: VisionLibraryImage[] = [
  // LUGARES & VIAGENS (cidades e pontos turísticos famosos)
  makeItem('vb-paris', 'Paris · Torre Eiffel', 'viagens', '1502602898657-3e91760cbb34', ['paris', 'frança', 'torre eiffel', 'europa', 'viagem', 'turismo']),
  makeItem('vb-maldivas', 'Ilhas Maldivas · Bangalôs', 'viagens', '1514282401047-d79a71a590e8', ['maldivas', 'praia', 'paraiso', 'ilha', 'mar', 'ferias', 'resort']),
  makeItem('vb-santorini', 'Santorini · Grécia', 'viagens', '1570077188670-e3a8d69ac5ff', ['santorini', 'grecia', 'europa', 'mar', 'viagem', 'casas brancas']),
  makeItem('vb-suica', 'Alpes Suíços · Montanhas', 'viagens', '1530122037265-a5f1f91d3b99', ['suica', 'alpes', 'neve', 'montanha', 'europa', 'trem', 'viagem']),
  makeItem('vb-ny', 'Nova York · Manhattan', 'viagens', '1496442226666-8d4d0e62e6e9', ['nova york', 'new york', 'eua', 'estados unidos', 'cidade', 'manhattan']),
  makeItem('vb-tokyo', 'Tóquio · Japão', 'viagens', '1540959733332-eab4deabeeaf', ['toquio', 'tokyo', 'japao', 'asia', 'viagem', 'cidade']),
  makeItem('vb-dubai', 'Dubai · Skyline de Luxo', 'viagens', '1512453979798-5ea266f8880c', ['dubai', 'emirados', 'luxo', 'arranha ceu', 'viagem']),
  makeItem('vb-rio', 'Rio de Janeiro · Cristo Redentor', 'viagens', '1483729558449-99ef09a8c325', ['rio de janeiro', 'cristo redentor', 'brasil', 'praia', 'turismo']),
  makeItem('vb-roma', 'Roma · Coliseu', 'viagens', '1552832230-c0197dd311b5', ['roma', 'italia', 'coliseu', 'europa', 'historia', 'viagem']),
  makeItem('vb-londres', 'Londres · Big Ben', 'viagens', '1513635269975-59663e0ac1ad', ['londres', 'inglaterra', 'reino unido', 'europa', 'viagem']),
  makeItem('vb-bali', 'Bali · Indonésia', 'viagens', '1537996194471-e657df975ab4', ['bali', 'indonesia', 'templo', 'natureza', 'praia', 'viagem']),
  makeItem('vb-aurora', 'Aurora Boreal · Islândia', 'viagens', '1483347756197-71ef80e95f73', ['aurora boreal', 'islandia', 'noruega', 'ceu', 'estrelas', 'viagem']),

  // IMÓVEIS & CASAS
  makeItem('vb-casa-moderna', 'Casa Moderna com Piscina', 'imoveis', '1600596542815-ffad4c1539a9', ['casa', 'mansao', 'imovel', 'piscina', 'arquitetura', 'lar', 'sonho']),
  makeItem('vb-mansao-luxo', 'Mansão Contemporânea', 'imoveis', '1613490493576-7fde63acd811', ['mansao', 'casa de luxo', 'imovel', 'piscina', 'arquitetura']),
  makeItem('vb-sala-estar', 'Sala de Estar Aconchegante', 'imoveis', '1600210492486-724fe5c67fb0', ['sala', 'apartamento', 'decoracao', 'interior', 'lar', 'casa']),
  makeItem('vb-cobertura', 'Cobertura com Vista Panorâmica', 'imoveis', '1502672260266-1c1ef2d93688', ['apartamento', 'cobertura', 'imovel', 'cidade', 'decoracao']),
  makeItem('vb-chale', 'Chalé na Serra', 'imoveis', '1518780664697-55e3ad937233', ['chale', 'casa de campo', 'montanha', 'madeira', 'natureza', 'imovel']),
  makeItem('vb-cozinha', 'Cozinha Gourmet Planejada', 'imoveis', '1556911220-bff31c812dba', ['cozinha', 'casa', 'reforma', 'imovel', 'decoracao']),
  makeItem('vb-quarto-luxo', 'Suíte Master Minimalista', 'imoveis', '1616594039964-ae9021a400a0', ['quarto', 'suite', 'casa', 'conforto', 'imovel']),
  makeItem('vb-chaves', 'Chaves da Casa Própria', 'imoveis', '1560518883-ce09059eeffa', ['chaves', 'casa propria', 'imovel', 'conquista', 'lar']),

  // CARROS & MOTOS
  makeItem('vb-porsche', 'Esportivo Branco · Porsche', 'carros', '1503376780353-7e6692767b70', ['carro', 'porsche', 'esportivo', 'luxo', 'automovel', 'veiculo']),
  makeItem('vb-ferrari', 'Superesportivo Vermelho', 'carros', '1583121274602-3e2820c69888', ['carro', 'ferrari', 'esportivo', 'vermelho', 'luxo', 'velocidade']),
  makeItem('vb-suv', 'SUV Executivo Premium', 'carros', '1519641471654-76ce0107ad1b', ['suv', 'carro', 'familia', 'viagem', 'executivo', 'veiculo']),
  makeItem('vb-mercedes', 'Sedã Executivo Preto', 'carros', '1618843479313-40f8afb4b4d8', ['mercedes', 'carro', 'seda', 'preto', 'luxo', 'executivo']),
  makeItem('vb-eletrico', 'Carro Elétrico Futurista', 'carros', '1560958089-b8a1929cea89', ['tesla', 'carro eletrico', 'tecnologia', 'moderno', 'carro']),
  makeItem('vb-moto', 'Moto Esportiva na Estrada', 'carros', '1558981806-ec527fa84c39', ['moto', 'motocicleta', 'estrada', 'liberdade', 'viagem']),
  makeItem('vb-estrada', 'Dirigindo com Liberdade', 'carros', '1494976388531-d1058494cdd8', ['carro', 'estrada', 'liberdade', 'volante', 'viagem']),

  // CASAL & FAMÍLIA
  makeItem('vb-casal-por-sol', 'Casal Feliz ao Pôr do Sol', 'familia', '1516589178581-6cd7833ae3b2', ['casal', 'amor', 'relacionamento', 'felicidade', 'por do sol', 'pessoas felizes']),
  makeItem('vb-familia-praia', 'Família Unida na Praia', 'familia', '1511895426328-dc8714191300', ['familia', 'filhos', 'praia', 'alegria', 'pessoas felizes', 'amor']),
  makeItem('vb-casamento', 'Casamento dos Sonhos', 'familia', '1519741497674-611481863552', ['casamento', 'noivos', 'casal', 'alianca', 'amor', 'familia']),
  makeItem('vb-amigos', 'Amigos Celebrando a Vida', 'familia', '1529156069898-49953e39b3ac', ['amigos', 'pessoas felizes', 'alegria', 'celebracao', 'amizade']),
  makeItem('vb-pais-filhos', 'Momento Especial com Filhos', 'familia', '1476703993599-0035a21b17a9', ['filhos', 'familia', 'pais', 'amor', 'carinho', 'crianca']),
  makeItem('vb-jantar-casal', 'Jantar Romântico', 'familia', '1529634806980-85c3dd6d34ac', ['casal', 'jantar', 'romance', 'amor', 'relacionamento']),
  makeItem('vb-sorriso', 'Sorriso & Plenitude', 'familia', '1494790108377-be9c29b29330', ['pessoas felizes', 'sorriso', 'alegria', 'autoestima', 'felicidade']),
  makeItem('vb-familia-ferias-praia', 'Família Feliz na Praia', 'familia', '1517164850305-99a3e65bb47e', ['familia na praia', 'familia', 'praia', 'ferias', 'mar', 'felicidade', 'momentos felizes']),
  makeItem('vb-familia-praia-por-sol', 'Família ao Pôr do Sol na Praia', 'familia', '1475503572774-15a45e5d60b9', ['familia na praia', 'pais e filhos', 'por do sol', 'praia', 'amor', 'familia']),
  makeItem('vb-criancas-praia', 'Crianças Brincando na Praia', 'familia', '1502086223501-7ea6ecd79368', ['criancas na praia', 'criancas', 'filhos', 'praia', 'areia', 'brincando', 'felicidade']),
  makeItem('vb-criancas-correndo', 'Crianças Correndo Felizes', 'familia', '1503454537195-1dcabb73ffb9', ['criancas', 'filhos', 'alegria', 'infancia', 'momentos felizes', 'sorriso']),
  makeItem('vb-familia-piquenique', 'Piquenique em Família no Parque', 'familia', '1529333166437-7750a6dd5a70', ['familia', 'piquenique', 'parque', 'natureza', 'momentos felizes', 'domingo']),
  makeItem('vb-abraco-familia', 'Abraço em Família & União', 'familia', '1609220136736-443140cffec6', ['familia', 'abraco', 'uniao', 'amor', 'lar', 'felicidade']),
  makeItem('vb-casal-praia', 'Casal Caminhando na Praia', 'familia', '1473496169904-658ba7c44d8a', ['casal', 'praia', 'amor', 'romance', 'viagem', 'momentos felizes']),
  makeItem('vb-bebe-pais', 'Pais Sorrindo com Bebê', 'familia', '1519689680058-324335c77eba', ['bebe', 'filhos', 'familia', 'pais', 'amor', 'realizacao']),
  makeItem('vb-familia-cozinha', 'Família Cozinhando Junta', 'familia', '1556910103-1c02745aae4d', ['familia', 'casa', 'jantar', 'momentos felizes', 'uniao', 'alegria']),
  makeItem('vb-amigos-por-sol', 'Amigos Celebrando ao Pôr do Sol', 'familia', '1506869640319-fe1a24fd76dc', ['amigos', 'celebracao', 'momentos felizes', 'por do sol', 'realizacoes', 'alegria']),

  // FINANÇAS & LIBERDADE
  makeItem('vb-dinheiro', 'Prosperidade & Abundância', 'financas', '1579621970563-ebec7560ff3e', ['dinheiro', 'financas', 'riqueza', 'prosperidade', 'investimentos', 'liberdade financeira']),
  makeItem('vb-investimentos', 'Crescimento Patrimonial', 'financas', '1611974789855-9c2a0a7236a3', ['investimentos', 'bolsa', 'acoes', 'dinheiro', 'financas', 'patrimonio']),
  makeItem('vb-ouro', 'Reserva de Valor & Ouro', 'financas', '1610375461246-83df859d849d', ['ouro', 'riqueza', 'dinheiro', 'financas', 'abundancia']),
  makeItem('vb-liberdade', 'Trabalho Remoto & Liberdade', 'financas', '1522202176988-66273c2fd55f', ['liberdade', 'nomade digital', 'trabalho remoto', 'dinheiro', 'tempo livre']),
  makeItem('vb-economia', 'Planejamento Financeiro', 'financas', '1554224155-6726b3ff858f', ['financas', 'planejamento', 'dinheiro', 'metas', 'independencia']),
  makeItem('vb-iate', 'Iate & Liberdade no Mar', 'financas', '1567899378494-47b22a2ae96a', ['iate', 'barco', 'luxo', 'mar', 'liberdade', 'prosperidade']),

  // SAÚDE & CORPO
  makeItem('vb-corrida', 'Corrida ao Amanhecer', 'saude', '1476480862126-209bfaa8edc8', ['corrida', 'saude', 'fitness', 'manha', 'exercicio', 'treino']),
  makeItem('vb-academia', 'Treino & Força Física', 'saude', '1534438327276-14e5300c3a48', ['academia', 'musculacao', 'treino', 'saude', 'corpo', 'fitness']),
  makeItem('vb-yoga', 'Yoga & Flexibilidade', 'saude', '1544367567-0f2fcb009e0b', ['yoga', 'saude', 'equilibrio', 'bem estar', 'alongamento']),
  makeItem('vb-alimentacao', 'Alimentação Saudável', 'saude', '1490645935967-10de6ba17061', ['alimentacao', 'dieta', 'saude', 'frutas', 'nutricao', 'energia']),
  makeItem('vb-natacao', 'Natação & Vitalidade', 'saude', '1530549387789-4c1017266635', ['natacao', 'piscina', 'esporte', 'saude', 'energia']),
  makeItem('vb-ciclismo', 'Ciclismo ao Ar Livre', 'saude', '1541625602330-2277a4c46182', ['bicicleta', 'ciclismo', 'saude', 'esporte', 'natureza']),

  // PETS
  makeItem('vb-golden', 'Golden Retriever Feliz', 'pets', '1552053831-71594a27632d', ['cachorro', 'pet', 'golden retriever', 'cao', 'animal', 'amor']),
  makeItem('vb-gato', 'Gatinho Aconchegante', 'pets', '1514888286974-6c03e2ca1dba', ['gato', 'gatinho', 'pet', 'felino', 'animal']),
  makeItem('vb-filhote', 'Filhote Fofo', 'pets', '1587300003388-59208cc962cb', ['filhote', 'cachorro', 'pet', 'fofo', 'cao']),
  makeItem('vb-pets-parque', 'Passeio com Pet', 'pets', '1548199973-03cce0bbc87b', ['cachorros', 'pet', 'parque', 'alegria', 'passeio']),

  // CARREIRA & SUCESSO
  makeItem('vb-escritorio', 'Escritório Executivo Moderno', 'carreira', '1497366216548-37526070297c', ['escritorio', 'empresa', 'carreira', 'negocios', 'sucesso']),
  makeItem('vb-setup', 'Home Office de Alta Performance', 'carreira', '1498050108023-c5249f4df085', ['home office', 'computador', 'trabalho', 'foco', 'carreira', 'tecnologia']),
  makeItem('vb-palco', 'Palestra & Liderança', 'carreira', '1475721027785-f74eccf877e2', ['palestra', 'lideranca', 'palco', 'sucesso', 'carreira', 'impacto']),
  makeItem('vb-formatura', 'Formatura & Conquista Acadêmica', 'carreira', '1523050854058-8df90110c9f1', ['formatura', 'diploma', 'estudos', 'faculdade', 'conquista']),
  makeItem('vb-livros', 'Biblioteca & Conhecimento', 'carreira', '1507842217343-583bb7270b66', ['livros', 'leitura', 'estudo', 'sabedoria', 'biblioteca']),

  // AVIÃO & PASSAPORTE
  makeItem('vb-aviao-janela', 'Janela do Avião nas Nuvens', 'aviacao', '1436491865332-7a61a109cc05', ['aviao', 'voo', 'nuvens', 'viagem', 'aeroporto', 'passaporte']),
  makeItem('vb-passaporte', 'Passaporte & Carimbos do Mundo', 'aviacao', '1544735716-392fe2489ffa', ['passaporte', 'viagem', 'mundo', 'aviao', 'turismo', 'internacional']),
  makeItem('vb-jatinho', 'Aviação Executiva', 'aviacao', '1540962351504-03099e0a754b', ['jatinho', 'aviao', 'luxo', 'viagem', 'liberdade']),
  makeItem('vb-aeroporto', 'Embarque para Novos Destinos', 'aviacao', '1464037866556-6812c9d1c72e', ['aeroporto', 'aviao', 'viagem', 'embarque', 'malas']),

  // NATUREZA & PAISAGENS
  makeItem('vb-montanhas', 'Montanhas ao Nascer do Sol', 'natureza', '1464822759023-fed622ff2c3b', ['montanha', 'paisagem', 'nascer do sol', 'natureza', 'topo']),
  makeItem('vb-cachoeira', 'Cachoeira Cristalina', 'natureza', '1432405972618-c60b0225b8f9', ['cachoeira', 'agua', 'natureza', 'paisagem', 'paz']),
  makeItem('vb-praia-por-sol', 'Praia Paradisíaca ao Entardecer', 'natureza', '1507525428034-b723cf961d3e', ['praia', 'mar', 'por do sol', 'paisagem', 'natureza']),
  makeItem('vb-floresta', 'Floresta com Raios de Sol', 'natureza', '1441974231531-c6227db76b6e', ['floresta', 'arvores', 'sol', 'natureza', 'paisagem', 'paz']),
  makeItem('vb-lago', 'Lago Espelhado na Montanha', 'natureza', '1506744038136-46273834b3fb', ['lago', 'montanha', 'paisagem', 'reflexo', 'natureza']),
  makeItem('vb-trilha-montanha', 'Trilha na Montanha ao Amanhecer', 'natureza', '1551632811-561732d1e306', ['trilha', 'trilhas', 'trekking', 'caminhada', 'montanha', 'natureza', 'aventura', 'superacao']),
  makeItem('vb-trilha-floresta', 'Trilha na Floresta Verde', 'natureza', '1448375240586-882707db888b', ['trilha', 'trilhas', 'floresta', 'natureza', 'caminhada', 'arvores', 'paz']),
  makeItem('vb-trilha-topo', 'Conquista no Topo da Trilha', 'natureza', '1454496522488-7a8e488e8606', ['trilha', 'topo', 'realizacoes', 'conquista', 'montanha', 'aventura', 'natureza']),
  makeItem('vb-acampamento', 'Acampamento Sob as Estrelas', 'natureza', '1504280390367-361c6d9f38f4', ['acampamento', 'camping', 'trilha', 'natureza', 'estrelas', 'aventura', 'liberdade']),
  makeItem('vb-caiaque-lago', 'Caiaque em Águas Cristalinas', 'natureza', '1472745942893-4b9f730c7668', ['caiaque', 'lago', 'natureza', 'aventura', 'paz', 'liberdade']),
  makeItem('vb-aurora-boreal', 'Vale Nevado & Céu Noturno', 'natureza', '1531366936337-7c912a4589a7', ['aurora boreal', 'natureza', 'viagem', 'sonho', 'ceu', 'magia']),
  makeItem('vb-canion-sol', 'Pôr do Sol no Cânion', 'natureza', '1469854523086-cc02fe5d8800', ['canion', 'estrada', 'trilha', 'natureza', 'viagem', 'liberdade']),
  makeItem('vb-campo-flores', 'Campo Florido ao Entardecer', 'natureza', '1490750967868-88aa4486c946', ['flores', 'campo', 'natureza', 'paz', 'paisagem', 'beleza']),
  makeItem('vb-trilha-costa', 'Trilha à Beira-Mar', 'natureza', '1501785888041-af3ef285b470', ['trilha', 'mar', 'costa', 'natureza', 'viagem', 'paisagem']),

  // ESPIRITUALIDADE & PAZ
  makeItem('vb-meditacao', 'Meditação & Clareza Interior', 'espiritualidade', '1506126613408-eca07ce68773', ['meditacao', 'paz', 'silencio', 'espiritualidade', 'calma', 'mente']),
  makeItem('vb-gratidao', 'Amanhecer de Gratidão', 'espiritualidade', '1470252649378-9c29740c9fa8', ['amanhecer', 'gratidao', 'luz', 'fe', 'espiritualidade', 'esperanca']),
  makeItem('vb-ceu-estrelado', 'Céu Estrelado & Propósito', 'espiritualidade', '1419242902214-272b3f66ee7a', ['estrelas', 'universo', 'proposito', 'cosmos', 'paz']),

  // ESTILO DE VIDA
  makeItem('vb-cafe-manha', 'Café da Manhã Especial', 'lifestyle', '1495474472287-4d71bcdd2085', ['cafe', 'manha', 'rotina', 'estilo de vida', 'prazer']),
  makeItem('vb-relogio', 'Relógio de Alta Relojoaria', 'lifestyle', '1523275335684-37898b6baf30', ['relogio', 'luxo', 'tempo', 'estilo de vida', 'conquista']),
  makeItem('vb-musica', 'Música & Criatividade', 'lifestyle', '1511379938547-c1f69419868d', ['musica', 'violao', 'piano', 'arte', 'criatividade', 'hobby']),
  makeItem('vb-fotografia', 'Fotografia & Memórias', 'lifestyle', '1502920917128-1aa500764cbd', ['camera', 'fotografia', 'viagem', 'arte', 'estilo de vida']),
  makeItem('vb-chaves-casa', 'Casa Nova · Realização do Sonho', 'imoveis', '1564013799919-ab600027ffc6', ['chaves', 'casa nova', 'realizacoes', 'conquista', 'imovel', 'sonho', 'momentos felizes']),
  makeItem('vb-linha-chegada', 'Cruzando a Linha de Chegada', 'saude', '1452626038306-9aae5e071dd3', ['maratona', 'corrida', 'realizacoes', 'conquista', 'vitoria', 'superacao', 'momentos felizes']),
  makeItem('vb-celebracao-sucesso', 'Celebrando Grandes Realizações', 'carreira', '1522071820081-009f0129c71c', ['realizacoes', 'sucesso', 'equipe', 'conquista', 'carreira', 'momentos felizes']),
  makeItem('vb-brinde-vitoria', 'Brinde às Conquistas da Vida', 'lifestyle', '1513151233558-d860c5398176', ['brinde', 'realizacoes', 'celebracao', 'momentos felizes', 'alegria', 'vitoria']),
  makeItem('vb-liberdade-topo', 'Braços Abertos para a Vida', 'lifestyle', '1499209974431-9dddcece7f88', ['momentos felizes', 'liberdade', 'realizacoes', 'alegria', 'gratidao', 'felicidade']),
];

// Dicionário PT -> EN para ampliar resultados dinâmicos na busca da biblioteca do servidor (Wikimedia Commons)
const PT_TO_EN_TERMS: Record<string, string> = {
  casa: 'modern luxury house',
  mansao: 'luxury mansion pool',
  apartamento: 'modern apartment interior',
  imovel: 'luxury real estate home',
  carro: 'sports car luxury',
  carros: 'luxury sports car',
  moto: 'motorcycle road',
  aviao: 'airplane sky travel',
  passaporte: 'passport travel airport',
  dinheiro: 'wealth finance success',
  riqueza: 'wealth luxury lifestyle',
  praia: 'tropical beach ocean',
  montanha: 'mountain landscape sunrise',
  paisagem: 'scenic nature landscape',
  paisagens: 'beautiful landscape nature',
  familia: 'happy family together',
  casal: 'happy couple sunset',
  casamento: 'wedding couple celebration',
  cachorro: 'happy dog golden retriever',
  gato: 'cute cat',
  pet: 'cute dog cat pet',
  pets: 'cute pets dog cat',
  academia: 'fitness gym workout',
  saude: 'healthy lifestyle fitness',
  viagem: 'travel destination landmark',
  viagens: 'world travel destinations',
  paris: 'Eiffel Tower Paris',
  londres: 'Big Ben London',
  roma: 'Colosseum Rome',
  grecia: 'Santorini Greece',
  maldivas: 'Maldives resort beach',
  suica: 'Swiss Alps Switzerland',
  japao: 'Tokyo Japan Mount Fuji',
  toquio: 'Tokyo skyline Japan',
  dubai: 'Dubai skyline Burj Khalifa',
  'nova york': 'New York City skyline',
  'rio de janeiro': 'Christ the Redeemer Rio de Janeiro',
  gramado: 'Gramado Brazil',
  disney: 'Magic Kingdom castle',
  barco: 'luxury yacht ocean',
  iate: 'luxury yacht sea',
  escritorio: 'modern executive office',
  formatura: 'university graduation celebration',
  meditacao: 'meditation sunrise peace',
  pessoas: 'happy smiling people',
  felizes: 'happy people smiling',
  livros: 'books library reading',
  cafe: 'morning coffee aesthetic',
  carreira: 'executive career success office',
  financas: 'wealth finance investment',
  espiritualidade: 'spirituality meditation sunrise peace',
  corrida: 'morning running sunrise fitness',
  yoga: 'yoga meditation wellness',
  chale: 'mountain cabin chalet wood',
  piscina: 'luxury swimming pool house',
  investimentos: 'stock market finance wealth',
  relogio: 'luxury wristwatch',
  musica: 'music guitar piano studio',
  fotografia: 'camera photography travel',
  trilha: 'mountain hiking trail nature',
  trilhas: 'forest mountain hiking trail',
  caminhada: 'hiking trail nature landscape',
  trekking: 'mountain trekking adventure',
  natureza: 'scenic nature forest waterfall mountain',
  acampamento: 'camping tent mountains stars',
  'familia na praia': 'happy family beach sunset ocean',
  'criancas na praia': 'happy kids children playing beach sand',
  criancas: 'happy children playing smiling',
  filhos: 'parents children happy family',
  'momentos felizes': 'happy moments celebration smiling people',
  realizacoes: 'achievement success celebration victory',
  realizacao: 'achievement success dream come true',
  conquista: 'success trophy celebration mountain top',
  conquistas: 'achievement celebration success',
  felicidade: 'happy joyful people smiling',
  piquenique: 'family picnic park sunny',
  maratona: 'marathon runner finish line victory',
  cachoeira: 'beautiful waterfall tropical nature',
  'aurora boreal': 'northern lights aurora borealis',
  floresta: 'green forest sunlight trail',
};

const MULTI_WORD_PT_KEYS = Object.keys(PT_TO_EN_TERMS)
  .filter((k) => k.includes(' '))
  .sort((a, b) => b.length - a.length);

export function normalizeSearchText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function translateVisionQueryToEnglish(rawQuery: string): string {
  let norm = normalizeSearchText(rawQuery);
  if (!norm) return '';
  if (PT_TO_EN_TERMS[norm]) return PT_TO_EN_TERMS[norm];
  for (const phrase of MULTI_WORD_PT_KEYS) {
    if (norm.includes(phrase)) {
      norm = norm.split(phrase).join(PT_TO_EN_TERMS[phrase]);
    }
  }
  const words = norm.split(/\s+/).filter(Boolean);
  const mapped = words.map((w) => PT_TO_EN_TERMS[w] || w);
  return mapped.join(' ');
}

export function searchCuratedVisionImages(
  query: string,
  category: VisionCategoryId = 'all'
): VisionLibraryImage[] {
  const norm = normalizeSearchText(query);
  const tokens = norm ? norm.split(/\s+/).filter((t) => t.length >= 2) : [];

  const filteredByCategory = CURATED_VISION_IMAGES.filter(
    (img) => category === 'all' || img.category === category
  );
  if (tokens.length === 0) return filteredByCategory;

  return filteredByCategory
    .map((img) => {
      const titleNorm = normalizeSearchText(img.title);
      const hay = normalizeSearchText(`${img.title} ${img.category} ${img.tags.join(' ')}`);
      const matchedCount = tokens.filter((tok) => hay.includes(tok)).length;
      if (matchedCount === 0) return null;
      let score = matchedCount * 10;
      if (matchedCount === tokens.length) score += 25;
      if (titleNorm.includes(norm)) score += 30;
      return { img, score };
    })
    .filter((entry): entry is { img: VisionLibraryImage; score: number } => entry !== null)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.img);
}
