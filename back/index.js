import express from "express"
import db from './repository/database.js'
import responsaveis from './repository/responsaveis.js'
import cors from 'cors'

const app = express();
let proximoId = db.reduce(
    (maiorId, produto) => Math.max(maiorId, Number(produto.id) || 0),
    0
) + 1
let proximaMovimentacaoId = 1
app.use(express.json())
app.use(cors())

app.get("/api/v1/responsaveis", (req, res) => {
    res.send({ message: responsaveis })
})

function aplicarMovimentacao(produto, tipo, quantidade) {
    if(tipo === "saida" && quantidade > produto.qtd){
        return "Inválido: quantidade maior que o estoque disponível."
    }

    produto.qtd = tipo === "entrada"
        ? produto.qtd + quantidade
        : produto.qtd - quantidade
    produto.movimentacoes.push({
        id: proximaMovimentacaoId++,
        tipo,
        quantidade,
        data: new Date().toISOString()
    })
    return null
}

//C
app.post("/api/v1/produto", (req, res) =>{
    const{nome, qtd, responsavel}=req.body || {}
    const quantidadeInformada = qtd !== undefined && qtd !== null && !(typeof qtd === "string" && qtd.trim() === "")
    const quantidade = quantidadeInformada ? Number(qtd) : 0

    if(!nome || !responsavel){
        return res.status(400).send({message:"Cadastro incompleto."})
    }

    if(quantidadeInformada && (
        (typeof qtd !== "number" && typeof qtd !== "string") ||
        !Number.isFinite(quantidade) ||
        !Number.isInteger(quantidade) ||
        quantidade < 0
    )){
        return res.status(400).send({message:"A quantidade deve ser um número inteiro maior ou igual a zero."})
    }

    if(!responsaveis.includes(responsavel)){
        return res.status(400).send({message:"Responsável inválido."})
    }

    const produto = {id: proximoId++, nome, qtd: 0, responsavel, movimentacoes: []}
    if(quantidade > 0){
        aplicarMovimentacao(produto, "entrada", quantidade)
    }

    db.push(produto)
    res.status(201).send({message: "Produto criado com sucesso.", produto})

})
//R
app.get("/api/v1/produto", (req, res) =>{
    res.send({message: db })
})
app.get("/api/v1/produto/:id", (req, res) =>{
    const produto = db.find(item => String(item.id) === req.params.id)
    if(!produto){
        return res.status(404).send({message: "Produto não encontrado"})
    }

    res.send({message: "Produto encontrado!", produto})

})

app.get("/api/v1/produto/:id/movimentacoes", (req, res) => {
    const produto = db.find(item => String(item.id) === req.params.id)
    if(!produto){
        return res.status(404).send({message:"Produto não encontrado."})
    }

    res.send({
        produto: {id: produto.id, nome: produto.nome, qtd: produto.qtd},
        message: produto.movimentacoes
    })
})

function movimentarEstoque(req, res) {
    const produto = db.find(item => String(item.id) === req.params.id)
    if(!produto){
        return res.status(404).send({message:"Produto não encontrado."})
    }

    const {qtd, tipoMovimentacao} = req.body || {}
    if(tipoMovimentacao !== "entrada" && tipoMovimentacao !== "saida"){
        return res.status(400).send({message:"Tipo de movimentação inválido."})
    }

    if(typeof qtd !== "number" || !Number.isInteger(qtd) || qtd <= 0){
        return res.status(400).send({message:"A quantidade da movimentação deve ser um número inteiro maior que zero."})
    }

    const erro = aplicarMovimentacao(produto, tipoMovimentacao, qtd)
    if(erro){
        return res.status(400).send({message: erro})
    }

    return res.send({
        message: `${tipoMovimentacao === "entrada" ? "Entrada" : "Saída"} registrada. Estoque atual: ${produto.qtd}.`,
        produto
    })
}

app.post("/api/v1/produto/:id/movimentacoes", (req, res) => {
    movimentarEstoque(req, res)
})

app.delete("/api/v1/produto/:id/movimentacoes/:movimentacaoId", (req, res) => {
    const produto = db.find(item => String(item.id) === req.params.id)
    if(!produto){
        return res.status(404).send({message:"Produto não encontrado."})
    }

    const movimentacaoId = Number(req.params.movimentacaoId)
    const index = produto.movimentacoes.findIndex(item => item.id === movimentacaoId)
    if(!Number.isInteger(movimentacaoId) || index === -1){
        return res.status(404).send({message:"Movimentação não encontrada."})
    }

    const movimentacao = produto.movimentacoes[index]
    const novoEstoque = movimentacao.tipo === "entrada"
        ? produto.qtd - movimentacao.quantidade
        : produto.qtd + movimentacao.quantidade

    if(novoEstoque < 0){
        return res.status(409).send({
            message:"Movimentação não removida: o estoque ficaria negativo."
        })
    }

    produto.qtd = novoEstoque
    produto.movimentacoes.splice(index, 1)
    return res.send({
        message:"Movimentação removida.",
        produto
    })
})

//D
app.delete("/api/v1/produto/:id", (req, res) =>{
    const index = db.findIndex(it => String(it.id) === req.params.id)

    if(index ===-1){
        return res.status(404).send ({ message: "Produto não encontrado."})
    }

    if(db[index].movimentacoes.length > 0){
        return res.status(409).send({
            message:"Não é possível remover um produto que já teve movimentações de estoque."
        })
    }

    db.splice(index,1)
    res.send ({ message: "produto deletado com sucesso"})
}) 

//Inicia o servidor Express na porta 3000 e define uma função de retorno de chamada
app.listen(3000,()=>{
    //Exibe uma mensagem no console quando o servidor estiver ativo.
    console.log("Servidor rodando na porta 3000");
});

