"""SQLAlchemy models for 163.com mock site."""
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()


class Article(db.Model):
    """News article model."""
    __tablename__ = 'articles'

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    summary = db.Column(db.String(500), nullable=False)
    content = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(50), nullable=False, index=True)
    subcategory = db.Column(db.String(50), nullable=False, index=True)
    author = db.Column(db.String(100), nullable=False)
    source = db.Column(db.String(100), nullable=False)
    image_url = db.Column(db.String(300), default='https://via.placeholder.com/640x360')
    comment_count = db.Column(db.Integer, default=0)
    view_count = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    comments = db.relationship('Comment', backref='article', lazy='dynamic',
                               cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'summary': self.summary,
            'content': self.content,
            'category': self.category,
            'subcategory': self.subcategory,
            'author': self.author,
            'source': self.source,
            'image_url': self.image_url,
            'comment_count': self.comment_count,
            'view_count': self.view_count,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S') if self.created_at else None,
            'updated_at': self.updated_at.strftime('%Y-%m-%d %H:%M:%S') if self.updated_at else None,
        }


class Comment(db.Model):
    """Comment model for articles."""
    __tablename__ = 'comments'

    id = db.Column(db.Integer, primary_key=True)
    article_id = db.Column(db.Integer, db.ForeignKey('articles.id'), nullable=False, index=True)
    username = db.Column(db.String(100), nullable=False)
    content = db.Column(db.Text, nullable=False)
    likes = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'article_id': self.article_id,
            'username': self.username,
            'content': self.content,
            'likes': self.likes,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S') if self.created_at else None,
        }


class SearchHistory(db.Model):
    """Search history model."""
    __tablename__ = 'search_history'

    id = db.Column(db.Integer, primary_key=True)
    query = db.Column(db.String(200), nullable=False, index=True)
    results_count = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'query': self.query,
            'results_count': self.results_count,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S') if self.created_at else None,
        }


# Helper functions

def get_articles_by_category(category, subcategory=None, page=1, per_page=20):
    """Get articles filtered by category and optional subcategory."""
    query = Article.query.filter_by(category=category)
    if subcategory:
        query = query.filter_by(subcategory=subcategory)
    query = query.order_by(Article.created_at.desc())
    return query.paginate(page=page, per_page=per_page, error_out=False)


def get_article_by_id(article_id):
    """Get a single article by ID."""
    return Article.query.get(article_id)


def get_comments_for_article(article_id, page=1, per_page=20):
    """Get comments for a specific article."""
    return Comment.query.filter_by(article_id=article_id)\
        .order_by(Comment.created_at.desc())\
        .paginate(page=page, per_page=per_page, error_out=False)


def add_comment(article_id, username, content):
    """Add a comment to an article."""
    comment = Comment(
        article_id=article_id,
        username=username,
        content=content
    )
    db.session.add(comment)
    # Update article comment count
    article = Article.query.get(article_id)
    if article:
        article.comment_count = (article.comment_count or 0) + 1
    db.session.commit()
    return comment


def search_articles(query_text, page=1, per_page=20):
    """Search articles by title, summary, or content using substring matching."""
    if not query_text:
        return None
    search_filter = db.or_(
        Article.title.contains(query_text),
        Article.summary.contains(query_text),
        Article.content.contains(query_text)
    )
    results = Article.query.filter(search_filter)\
        .order_by(Article.created_at.desc())\
        .paginate(page=page, per_page=per_page, error_out=False)

    # Log the search
    history = SearchHistory(query=query_text, results_count=results.total)
    db.session.add(history)
    db.session.commit()

    return results


def get_latest_articles(limit=10):
    """Get the most recent articles across all categories."""
    return Article.query.order_by(Article.created_at.desc()).limit(limit).all()


def get_hot_articles(limit=10):
    """Get articles with the most views."""
    return Article.query.order_by(Article.view_count.desc()).limit(limit).all()


def get_most_commented_articles(limit=10):
    """Get articles with the most comments."""
    return Article.query.order_by(Article.comment_count.desc()).limit(limit).all()


def increment_view_count(article_id):
    """Increment the view count for an article."""
    article = Article.query.get(article_id)
    if article:
        article.view_count = (article.view_count or 0) + 1
        db.session.commit()
