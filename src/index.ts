import { addFileS3, fileExistsS3, formatExportFileName } from "./s3_actions.js";
import { clearProducts } from "./clear_products.js";
import { getPcdbData } from "./get_pcdb_data.js";
import { importProducts } from "./import_products_s3.js";

export const handler = async () => {
	const sensitiveBucketName = process.env.BUCKET_NAME;
	if (!sensitiveBucketName) {
		throw new Error("Missing BUCKET_NAME environment variable");
	}

  	const sensitiveData = await getPcdbData({ sensitive: true });
  	const sensitiveFilename = formatExportFileName(sensitiveData);

	const fileExists = await fileExistsS3(sensitiveBucketName, sensitiveFilename);

	if (!fileExists) {
		await addFileS3(sensitiveBucketName, sensitiveFilename, JSON.stringify(sensitiveData));
	  	await clearProducts();
	  	await importProducts(sensitiveFilename);
	}
};
