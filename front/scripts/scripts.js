const apiBase = 'http://localhost:3000/api/v1'

async function criar(event){
    event.preventDefault()

    const nome = document.getElementById('produto').value.trim()
    const valorQuantidade = document.getElementById('qtdCadastro').value
    const responsavel = document.getElementById('responsaveis').value
    const resultado = document.getElementById('resultadoCadastro')
    const quantidade = Number(valorQuantidade)

    if(valorQuantidade !== '' && (!Number.isInteger(quantidade) || quantidade < 0)){
        resultado.textContent = 'A quantidade inicial deve ser um número inteiro maior ou igual a zero.'
        return
    }

    try{
        const response = await fetch(`${apiBase}/produto`,{
            method:"POST",
            headers:{
                "Content-Type":"application/json"
            },
            body:JSON.stringify({
                nome,
                qtd: valorQuantidade === '' ? undefined : quantidade,
                responsavel
            })
        })
        const data = await response.json()

        if(!response.ok){
            resultado.textContent = data.message
            return
        }

        resultado.textContent = `${data.message} ID: ${data.produto.id}`
        event.target.reset()

        try{
            await carregarProdutos()
        }catch(error){
            resultado.textContent += ` Não foi possível atualizar a lista: ${error.message}`
        }
    }catch(error){
        resultado.textContent = `Não foi possível cadastrar o produto: ${error.message}`
    }
}

async function carregarResponsaveis(){
    const response = await fetch(`${apiBase}/responsaveis`)
    const data = await response.json()
    if(!response.ok){
        throw new Error(data.message || 'Não foi possível carregar os responsáveis.')
    }

    const select = document.getElementById('responsaveis')
    select.replaceChildren(new Option('Selecione um responsável...', ''))

    data.message.forEach(nome => {
        const option = new Option(nome, nome)
        select.appendChild(option)
    })
}

function preencherProdutos(selectId, produtos){
    const select = document.getElementById(selectId)
    const produtoSelecionado = select.value
    select.replaceChildren(new Option('Selecione um produto...', ''))

    produtos.forEach(produto => {
        const descricao = `ID ${produto.id} — ${produto.nome} (estoque: ${produto.qtd})`
        select.appendChild(new Option(descricao, String(produto.id)))
    })

    if(produtos.some(produto => String(produto.id) === produtoSelecionado)){
        select.value = produtoSelecionado
    }
}

async function carregarProdutos(){
    const response = await fetch(`${apiBase}/produto`)
    const data = await response.json()
    if(!response.ok){
        throw new Error(data.message || 'Não foi possível carregar os produtos.')
    }

    const produtos = data.message
    preencherProdutos('produtoEntrada', produtos)
    preencherProdutos('produtoSaida', produtos)
    preencherProdutos('produtoRemocao', produtos)
    preencherProdutos('produtoRelatorio', produtos)

    const listaProdutos = document.getElementById('listaProdutos')
    listaProdutos.replaceChildren()

    if(produtos.length === 0){
        const itemVazio = document.createElement('li')
        itemVazio.className = 'empty-state'
        itemVazio.textContent = 'Nenhum produto cadastrado.'
        listaProdutos.appendChild(itemVazio)
        return
    }

    produtos.forEach(produto => {
        const item = document.createElement('li')
        item.className = 'product-item'
        item.textContent = `#${produto.id} · ${produto.nome} — ${produto.qtd} em estoque`
        listaProdutos.appendChild(item)
    })
}

async function carregarRelatorio(){
    const id = document.getElementById('produtoRelatorio').value
    const resultado = document.getElementById('resultadoRelatorio')
    const lista = document.getElementById('listaMovimentacoes')
    lista.replaceChildren()

    if(!id){
        resultado.textContent = ''
        const itemVazio = document.createElement('li')
        itemVazio.className = 'empty-state'
        itemVazio.textContent = 'Selecione um produto para ver as movimentações.'
        lista.appendChild(itemVazio)
        return
    }

    try{
        const response = await fetch(`${apiBase}/produto/${encodeURIComponent(id)}/movimentacoes`)
        const data = await response.json()
        if(!response.ok){
            throw new Error(data.message || 'Não foi possível carregar as movimentações.')
        }

        resultado.textContent = `${data.produto.nome} — estoque atual: ${data.produto.qtd}`
        if(data.message.length === 0){
            const itemVazio = document.createElement('li')
            itemVazio.className = 'empty-state'
            itemVazio.textContent = 'Este produto ainda não tem movimentações.'
            lista.appendChild(itemVazio)
            return
        }

        data.message.forEach(movimentacao => {
            const item = document.createElement('li')
            item.className = 'movement-item'
            item.dataset.type = movimentacao.tipo

            const detalhes = document.createElement('div')
            detalhes.className = 'movement-details'

            const tipo = document.createElement('strong')
            tipo.className = 'movement-type'
            tipo.textContent = movimentacao.tipo === 'entrada' ? 'Entrada' : 'Saída'

            const dataHora = document.createElement('time')
            dataHora.className = 'movement-date'
            dataHora.dateTime = movimentacao.data
            dataHora.textContent = new Date(movimentacao.data).toLocaleString('pt-BR')

            const quantidade = document.createElement('span')
            quantidade.textContent = `Quantidade: ${movimentacao.quantidade}`

            detalhes.append(tipo, quantidade, dataHora)

            const botaoRemover = document.createElement('button')
            botaoRemover.className = 'button button-danger'
            botaoRemover.type = 'button'
            botaoRemover.textContent = 'Remover movimentação'
            botaoRemover.addEventListener('click', () => removerMovimentacao(id, movimentacao.id))

            item.append(detalhes, botaoRemover)
            lista.appendChild(item)
        })
    }catch(error){
        resultado.textContent = error.message
    }
}

async function atualizarProdutosERelatorio(id){
    await carregarProdutos()
    if(document.getElementById('produtoRelatorio').value === String(id)){
        await carregarRelatorio()
    }
}

async function movimentarEstoque(event, tipo){
    event.preventDefault()

    const selectId = tipo === 'entrada' ? 'produtoEntrada' : 'produtoSaida'
    const quantidadeId = tipo === 'entrada' ? 'qtdEntrada' : 'qtdSaida'
    const resultadoId = tipo === 'entrada' ? 'resultadoEntrada' : 'resultadoSaida'
    const id = document.getElementById(selectId).value
    const valorQuantidade = document.getElementById(quantidadeId).value
    const quantidade = Number(valorQuantidade)
    const resultado = document.getElementById(resultadoId)

    if(!id){
        resultado.textContent = 'Selecione um produto.'
        return
    }
    if(valorQuantidade === '' || !Number.isInteger(quantidade) || quantidade <= 0){
        resultado.textContent = 'Informe uma quantidade inteira maior que zero.'
        return
    }

    try{
        const response = await fetch(`${apiBase}/produto/${encodeURIComponent(id)}/movimentacoes`,{
            method:"POST",
            headers:{
                "Content-Type":"application/json"
            },
            body:JSON.stringify({qtd: quantidade, tipoMovimentacao: tipo})
        })
        const data = await response.json()
        resultado.textContent = data.message

        if(response.ok){
            event.target.reset()
            try{
                await atualizarProdutosERelatorio(id)
            }catch(error){
                resultado.textContent += ` A lista não pôde ser atualizada: ${error.message}`
            }
        }
    }catch(error){
        resultado.textContent = `Não foi possível registrar a movimentação: ${error.message}`
    }
}

async function removerMovimentacao(produtoId, movimentacaoId){
    const resultado = document.getElementById('resultadoRelatorio')

    try{
        const response = await fetch(
            `${apiBase}/produto/${encodeURIComponent(produtoId)}/movimentacoes/${encodeURIComponent(movimentacaoId)}`,
            {method:"DELETE"}
        )
        const data = await response.json()
        resultado.textContent = data.message
        if(!response.ok){
            return
        }

        try{
            await atualizarProdutosERelatorio(produtoId)
            resultado.textContent = data.message
        }catch(error){
            resultado.textContent += ` A lista não pôde ser atualizada: ${error.message}`
        }
    }catch(error){
        resultado.textContent = `Não foi possível remover a movimentação: ${error.message}`
    }
}

async function deletar(event){
    event.preventDefault()

    const id = document.getElementById('produtoRemocao').value
    const resultado = document.getElementById('resultadoRemocao')
    if(!id){
        resultado.textContent = 'Selecione um produto.'
        return
    }

    try{
        const response = await fetch(`${apiBase}/produto/${encodeURIComponent(id)}`,{
            method:"DELETE"
        })
        const data = await response.json()
        resultado.textContent = data.message

        if(response.ok){
            event.target.reset()
            try{
                await carregarProdutos()
                await carregarRelatorio()
            }catch(error){
                resultado.textContent += ` A lista não pôde ser atualizada: ${error.message}`
            }
        }
    }catch(error){
        resultado.textContent = `Não foi possível remover o produto: ${error.message}`
    }
}

function configurarAbas(){
    const abas = Array.from(document.querySelectorAll('[role="tab"]'))

    function selecionarAba(abaSelecionada){
        abas.forEach(aba => {
            const selecionada = aba === abaSelecionada
            aba.setAttribute('aria-selected', String(selecionada))
            aba.tabIndex = selecionada ? 0 : -1
            document.getElementById(aba.getAttribute('aria-controls')).hidden = !selecionada
        })
        if(abaSelecionada.id === 'tabRelatorio'){
            carregarRelatorio()
        }
    }

    abas.forEach((aba, indice) => {
        aba.addEventListener('click', () => selecionarAba(aba))
        aba.addEventListener('keydown', event => {
            let proximoIndice
            if(event.key === 'ArrowRight'){
                proximoIndice = (indice + 1) % abas.length
            }else if(event.key === 'ArrowLeft'){
                proximoIndice = (indice - 1 + abas.length) % abas.length
            }else if(event.key === 'Home'){
                proximoIndice = 0
            }else if(event.key === 'End'){
                proximoIndice = abas.length - 1
            }else{
                return
            }

            event.preventDefault()
            abas[proximoIndice].focus()
            selecionarAba(abas[proximoIndice])
        })
    })
}

document.getElementById('formCadastro').addEventListener('submit', criar)
document.getElementById('formEntrada').addEventListener('submit', event => movimentarEstoque(event, 'entrada'))
document.getElementById('formSaida').addEventListener('submit', event => movimentarEstoque(event, 'saida'))
document.getElementById('formRemocao').addEventListener('submit', deletar)
document.getElementById('produtoRelatorio').addEventListener('change', carregarRelatorio)
document.getElementById('atualizarProdutos').addEventListener('click', async () => {
    const resultado = document.getElementById('resultadoLista')
    try{
        await carregarProdutos()
        await carregarRelatorio()
        resultado.textContent = 'Lista atualizada.'
    }catch(error){
        resultado.textContent = error.message
    }
})

configurarAbas()
carregarResponsaveis().catch(error => {
    document.getElementById('resultadoCadastro').textContent = error.message
})
carregarProdutos().catch(error => {
    document.getElementById('resultadoLista').textContent = error.message
})
