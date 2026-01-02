const express = require('express');
const app = express();

const userModel = require("./models/user");
const postModel = require("./models/post");
const cookieParser = require('cookie-parser');
const bcrypt = require('bcrypt');

app.set("view engine","ejs");
app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use(cookieParser());
const jwt = require('jsonwebtoken');
const user = require('./models/user');

app.get('/',(req,res)=>{
    res.render('index');
})


app.post('/register',async (req,res)=>{
    let {username,name,email,age,password} = req.body;
    let userfind = await userModel.findOne({email});
    if(userfind) return res.status(500).send("user already registered");

    bcrypt.genSalt(10,(err,salt)=>{
        bcrypt.hash(password,salt,async (err,hash)=>{
            let user = await userModel.create({
                username,
                name,
                age,
                email,
                password:hash
            })
            let token = jwt.sign({email:email,userid:user._id},"secret");
            res.cookie("token",token);
            res.send("Registered");
        })
    })
})

app.get('/login',(req,res)=>{
    res.render('login');
})

app.post('/login',async (req,res)=>{
    let {email,password} = req.body;
    let userfind = await userModel.findOne({email});
    if(!userfind) return res.status(500).send("Something went wrong");

    bcrypt.compare(password, userfind.password, function(err, result) {
        if(result){
            let token = jwt.sign({email:email,userid:userfind._id},"secret");
            res.cookie("token",token);
            res.status(200).redirect('/profile');
        }else{
            res.redirect("/login");
        }
    });
})

app.get('/logout',(req,res)=>{
    res.cookie("token","");
    res.redirect('/login');
})


app.get('/profile',isLoggedin, async (req,res)=>{
    let user = await userModel.findOne({email:req.user.email});  
    await user.populate("posts");  
    res.render('profile',{user}); 
})

app.post('/post',isLoggedin, async (req,res)=>{
    let user = await userModel.findOne({email:req.user.email});    
    let post = await postModel.create({
        user: user._id,
        content: req.body.content,

    }) 

    user.posts.push(post._id);
    await user.save();
    res.redirect("./profile");
})


function isLoggedin(req,res,next){   //for profile route
    if(!req.cookies.token )  res.redirect("/login");
    
    let decoded = jwt.verify(req.cookies.token, "secret");    
    req.user = decoded;
    next(); 
}

app.get('/like/:id',isLoggedin,async (req,res)=>{
    let post = await postModel.findOne({_id:req.params.id}).populate("user");
    if(post.likes.indexOf(req.user.userid) === -1){
        post.likes.push(req.user.userid); 
    }else{
        post.likes.splice(post.likes.indexOf(req.user.userid),1);
    }
    
    await post.save();
    res.redirect("/profile");
})

app.get('/edit/:id',isLoggedin,async (req,res)=>{
    let post = await postModel.findOne({_id:req.params.id}).populate("user");
    res.render('edit',{post});
})


app.post('/update/:id',isLoggedin, async (req,res)=>{
    let post = await postModel.findOneAndUpdate({_id:req.params.id},{content:req.body.content});

    res.redirect("/profile");
})


app.listen(3000);