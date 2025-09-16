var express = require('express');
var router = express.Router();
const AWS = require('aws-sdk');
const multer = require('multer');
const fs = require('fs');
require('dotenv').config();

AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

const s3 = new AWS.S3();

router.get('/', async (req, res) => {
  const buckets = await s3.listBuckets().promise();
  res.render('index', { buckets: buckets.Buckets });
});

router.get('/buckets/create', (req, res) => {
  res.render('create');
});

router.post('/buckets/nuevo', async (req, res) => {
  const { bucketName } = req.body;
  await s3.createBucket({ Bucket: bucketName }).promise();
  res.redirect('/');
});

router.get('/buckets/:bucketName', async (req, res) => {
  const { bucketName } = req.params;
  const objects = await s3.listObjectsV2({ Bucket: bucketName }).promise();
  res.render('contenido', { bucketName, files: objects.Contents });
});

router.post('/buckets/:bucketName/upload', upload.single('file'), async (req, res) => {
  const { bucketName } = req.params;
  const file = req.file;
  const fileContent = fs.readFileSync(file.path);

  await s3.upload({
    Bucket: bucketName,
    Key: file.originalname,
    Body: fileContent
  }).promise();

  fs.unlinkSync(file.path);
  res.redirect(`/buckets/${bucketName}`);
});

router.get('/buckets/:bucketName/download/:fileKey', (req, res) => {
  const { bucketName, fileKey } = req.params;
  const params = { Bucket: bucketName, Key: fileKey };

  res.attachment(fileKey);
  s3.getObject(params).createReadStream().pipe(res);
});

router.get('/buckets/:bucketName/delete/:fileKey', async (req, res) => {
  const { bucketName, fileKey } = req.params;
  await s3.deleteObject({ Bucket: bucketName, Key: fileKey }).promise();
  res.redirect(`/buckets/${bucketName}`);
});

router.get('/buckets/delete/:bucketName', async (req, res) => {
  const { bucketName } = req.params;

  const objects = await s3.listObjectsV2({ Bucket: bucketName }).promise();
  if (objects.Contents.length > 0) {
    const deleteParams = { 
      Bucket: bucketName, 
      Delete: { Objects: objects.Contents.map(obj => ({ Key: obj.Key })) } 
    };
    await s3.deleteObjects(deleteParams).promise();
  }
  await s3.deleteBucket({ Bucket: bucketName }).promise();
  res.redirect('/');
});

module.exports = router;
