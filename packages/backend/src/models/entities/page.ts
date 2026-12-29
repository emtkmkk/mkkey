/**
 * @packageDocumentation
 *
 * ページ（ユーザーが作成する固定ページ）エンティティ。
 *
 * @remarks
 * - **役割**: ユーザー作成の固定ページを DB に保持し、API のページ取得・更新で利用する。
 *
 * @see {@link models/repositories/page} ページリポジトリ
 * @internal
 */
import {
	Entity,
	Index,
	JoinColumn,
	Column,
	PrimaryColumn,
	ManyToOne,
} from "typeorm";
import { User } from "./user.js";
import { id } from "../id.js";
import { DriveFile } from "./drive-file.js";

@Entity()
@Index(['userId', 'name'], { unique: true })
export class Page {
	@PrimaryColumn(id())
	public id: string;

	@Index()
	@Column('timestamp with time zone', {
		comment: 'ページの作成日時',
	})
	public createdAt: Date;

	@Index()
	@Column('timestamp with time zone', {
		comment: 'ページの更新日時',
	})
	public updatedAt: Date;

	@Column('varchar', {
		length: 256,
	})
	public title: string;

	@Index()
	@Column('varchar', {
		length: 256,
	})
	public name: string;

	@Column('varchar', {
		length: 256, nullable: true,
	})
	public summary: string | null;

	@Column('boolean')
	public alignCenter: boolean;

	@Column('boolean')
	public isPublic: boolean;

	@Column('varchar', {
		length: 32,
	})
	public font: string;

	@Index()
	@Column({
		...id(),
		comment: 'The ID of author.',
	})
	public userId: User["id"];

	@ManyToOne(type => User, {
		onDelete: 'CASCADE',
	})
	@JoinColumn()
	public user: User | null;

	@Column({
		...id(),
		nullable: true,
	})
	public eyeCatchingImageId: DriveFile["id"] | null;

	/**
	 * アイキャッチ画像。
	 *
	 * @remarks
	 * NB: 画像をドライブから消してもページは残し、アイキャッチ画像だけを外す。CASCADE にするとページごと消える。
	 *
	 * @internal
	 */
	@ManyToOne(type => DriveFile, {
		onDelete: 'SET NULL',
	})
	@JoinColumn()
	public eyeCatchingImage: DriveFile | null;

	@Column('jsonb', {
		default: [],
	})
	public content: Record<string, any>[];

	@Column('jsonb', {
		default: [],
	})
	public variables: Record<string, any>[];

	@Column('varchar', {
		length: 65536,
		default: '',
	})
	public script: string;

	/**
	 * public ... 公開
	 * followers ... フォロワーのみ
	 * specified ... visibleUserIds で指定したユーザーのみ
	 */
	@Column('enum', { enum: ['public', 'followers', 'specified'] })
	public visibility: "public" | "followers" | "specified";

	@Index()
	@Column({
		...id(),
		array: true, default: '{}',
	})
	public visibleUserIds: User["id"][];

	@Column('integer', {
		default: 0,
	})
	public likedCount: number;

	@Column('integer', {
		default: 0,
	})
	public userpv: number;

	constructor(data: Partial<Page>) {
		if (data == null) return;

		for (const [k, v] of Object.entries(data)) {
			(this as any)[k] = v;
		}
	}
}
