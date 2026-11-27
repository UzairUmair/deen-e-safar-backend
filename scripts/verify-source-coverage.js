import {connectDatabase} from '../src/config/database.js';
let connection;
try {
 connection=await connectDatabase(process.env.MONGODB_URI);
 const coverage=await connection.collection('sourcepassages').aggregate([{$group:{_id:{type:'$sourceType',language:'$language',review:'$reviewStatus',license:'$licenseMetadata.status'},count:{$sum:1}}}]).toArray();
 console.log(JSON.stringify({mongoConnected:true,coverage}));
}catch{console.log(JSON.stringify({mongoConnected:false,error:'Database verification failed; credentials suppressed'}));process.exitCode=1;}
finally{await connection?.close();}
