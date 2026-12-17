const jwt=require('jsonwebtoken'); const {User}=require('../models');
exports.auth=async(req,res,next)=>{try{const token=(req.headers.authorization||'').replace(/^Bearer /,'');const data=jwt.verify(token,process.env.JWT_SECRET);req.user=await User.findById(data.sub);if(!req.user)throw Error();next()}catch(e){res.status(401).json({message:'Vui lòng đăng nhập'})}};
exports.admin=(req,res,next)=>req.user.role==='admin'?next():res.status(403).json({message:'Không có quyền'});
