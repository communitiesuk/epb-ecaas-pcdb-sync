import { addFileS3, fileExistsS3, formatExportFileName } from "./s3_actions.js";
import { clearProducts } from "./clear_products.js";
import { getPcdbData } from "./get_pcdb_data.js";
import { importProducts } from "./import_products_s3.js";
import { gzipSync } from "node:zlib";

export const handler = async () => {
	const sensitiveBucketName = process.env.BUCKET_NAME;
	const nonSensitiveBucketName = process.env.NON_SENSITIVE_BUCKET_NAME;
	if (!sensitiveBucketName || !nonSensitiveBucketName) {
	  throw new Error(
		"Missing environment variables: BUCKET_NAME or NON_SENSITIVE_BUCKET_NAME"
	  );
	}

  	const sensitiveData = await getPcdbData({ sensitive: true });
  	const sensitiveFilename = formatExportFileName(sensitiveData);

	const fileExists = await fileExistsS3(sensitiveBucketName, sensitiveFilename);

	if (!fileExists) {
	  	const nonSensitiveData = await getPcdbData({sensitive: false});

		await addFileS3(sensitiveBucketName, sensitiveFilename, JSON.stringify(sensitiveData));
	  	await clearProducts();
	  	await importProducts(sensitiveFilename);

	  	await addFileS3(nonSensitiveBucketName, "latest.json", gzipSync(JSON.stringify(nonSensitiveData)), "gzip")
	}
};
