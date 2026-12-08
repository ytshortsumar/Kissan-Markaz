import bcrypt from "bcryptjs";
import User from "../../models/User.js";
import jwt from "jsonwebtoken";

export const LoginUser = async (req, res) => {
  try {
    const email = req.body.email;
    const password = req.body.password;


    const userExist = await User.findOne({ email });
     

    if(!userExist){
        return res.status(404).json({
            message:"User Not Found"
        })
    }

        const isMatch = await bcrypt.compare(password,userExist.password);
         if(!isMatch){
            return res.status(400).json({
                message:"Invalid Credentials"
            })
         }
   


  

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
