import { addFileS3, deleteFileS3, fileExistsS3, formatExportFileName } from "./s3_actions.js";
import { clearProducts } from "./clear_products.js";
import { getPcdbData } from "./get_pcdb_data.js";
import { importProducts } from "./import_products_s3.js";
import { gzipSync } from "node:zlib";

export const handler = async () => {
	const sensitiveBucketName = process.env.BUCKET_NAME;
	const nonSensitiveBucketName = process.env.NON_SENSITIVE_BUCKET_NAME;
  	const nonSensitiveObjectKey = process.env.NON_SENSITIVE_OBJECT_KEY;
	if (!sensitiveBucketName || !nonSensitiveBucketName || !nonSensitiveObjectKey) {
	  throw new Error(
		"Missing environment variables: BUCKET_NAME, NON_SENSITIVE_BUCKET_NAME or NON_SENSITIVE_OBJECT_KEY"
	  );
	}

  	const sensitiveData = await getPcdbData({ sensitive: true });
  	const sensitiveFilename = formatExportFileName(sensitiveData);

	const fileExists = await fileExistsS3(sensitiveBucketName, sensitiveFilename);

	if (!fileExists) {
	  	const nonSensitiveData = await getPcdbData({sensitive: false});

		await addFileS3(sensitiveBucketName, sensitiveFilename, JSON.stringify(sensitiveData), "application/json");

		try {
	  		await clearProducts();
	  		await importProducts(sensitiveFilename);

	  		await addFileS3(nonSensitiveBucketName, nonSensitiveObjectKey, gzipSync(JSON.stringify(nonSensitiveData)), "application/gzip", "gzip");
		} catch (err) {
		  // if one of the steps above fails, delete the sensitive file from the bucket so that when the lambda reruns,
		  // the fileExists check will be false
		  console.log(`Sync failed, deleting ${sensitiveFilename} from ${sensitiveBucketName} to restore pre-sync state`);

		  await deleteFileS3(sensitiveBucketName, sensitiveFilename).catch((cleanupErr) =>
			console.error(`Failed to delete ${sensitiveFilename} from ${sensitiveBucketName}:`, cleanupErr)
		  );

		  throw err;
		}
	}
};
