import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
const root = process.cwd();
const types = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.svg': 'image/svg+xml',
};
http
	.createServer(async (req, res) => {
		try {
			const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
			const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
			if (!file.startsWith(root + '/') || path.split('/').some((x) => x.startsWith('.'))) {
				res.writeHead(403);
				res.end();
				return;
			}
			const data = await readFile(file);
			res.writeHead(200, {
				'Content-Type': types[extname(file)] || 'text/plain',
				'Cache-Control': 'no-store',
			});
			res.end(data);
		} catch {
			res.writeHead(404);
			res.end('Not found');
		}
	})
	.listen(5173, '127.0.0.1', () => console.log('Local: http://127.0.0.1:5173'));
